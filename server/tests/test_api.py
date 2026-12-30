from unittest.mock import MagicMock, call

import pytest
from fastapi.testclient import TestClient

from app.dependencies import get_supabase
from app.main import app, get_current_user_id

USER_ID = "00000000-0000-0000-0000-000000000000"
OTHER_ID = "11111111-1111-1111-1111-111111111111"


@pytest.fixture(autouse=True)
def clear_overrides():
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def mock_db():
    db = MagicMock()
    app.dependency_overrides[get_supabase] = lambda: db
    return db


@pytest.fixture
def authed(mock_db):
    """Authenticate every request as USER_ID."""
    app.dependency_overrides[get_current_user_id] = lambda: USER_ID
    return mock_db


class TestHealthCheck:
    def test_root_is_public(self, client):
        response = client.get("/")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"


class TestAuth:
    def test_missing_authorization_header_is_rejected(self, client, mock_db):
        assert client.get(f"/user/progress/{USER_ID}").status_code == 401

    def test_non_bearer_scheme_is_rejected(self, client, mock_db):
        response = client.get(
            f"/user/progress/{USER_ID}",
            headers={"Authorization": "Basic abc123"},
        )
        assert response.status_code == 401
        # the token must never reach supabase
        mock_db.auth.get_user.assert_not_called()

    def test_invalid_token_is_rejected(self, client, mock_db):
        mock_db.auth.get_user.side_effect = Exception("bad token")
        response = client.get(
            f"/user/progress/{USER_ID}",
            headers={"Authorization": "Bearer garbage"},
        )
        assert response.status_code == 401

    def test_token_without_user_is_rejected(self, client, mock_db):
        mock_db.auth.get_user.return_value = MagicMock(user=None)
        response = client.get(
            f"/user/progress/{USER_ID}",
            headers={"Authorization": "Bearer expired"},
        )
        assert response.status_code == 401

    def test_empty_bearer_is_not_sent_to_auth_service(self, client, mock_db):
        response = client.get(
            f"/user/progress/{USER_ID}", headers={"Authorization": "Bearer "}
        )
        assert response.status_code == 401
        mock_db.auth.get_user.assert_not_called()

    def test_valid_token_resolves_to_its_user(self, client, mock_db):
        mock_db.auth.get_user.return_value = MagicMock(user=MagicMock(id=USER_ID))
        chain = mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value
        chain.order().order().range().execute.return_value = MagicMock(data=[], count=0)

        response = client.get(
            f"/user/progress/{USER_ID}",
            headers={"Authorization": "Bearer valid-token"},
        )
        assert response.status_code == 200
        mock_db.auth.get_user.assert_called_once_with("valid-token")


class TestProgress:
    def test_cannot_read_another_users_progress(self, client, authed):
        response = client.get(f"/user/progress/{OTHER_ID}")
        assert response.status_code == 403

    def test_new_user_gets_empty_progress(self, client, authed):
        chain = authed.table.return_value.select.return_value.eq.return_value.eq.return_value
        chain.order().order().range().execute.return_value = MagicMock(data=[], count=0)

        response = client.get(f"/user/progress/{USER_ID}")
        assert response.status_code == 200
        assert response.json() == {
            "completed_lessons": [],
            "average_wpm": 0,
            "average_accuracy": 0,
        }

    def test_aggregates_deduped_lessons_and_means(self, client, authed):
        chain = authed.table.return_value.select.return_value.eq.return_value.eq.return_value
        page = chain.order().order().range().execute.return_value
        page.count = 3
        page.data = [
            {"lesson_id": "1.1.1", "wpm": 30, "accuracy": 90},
            {"lesson_id": "1.1.1", "wpm": 50, "accuracy": 100},
            {"lesson_id": "1.1.2", "wpm": None, "accuracy": None},  # bad row tolerated
        ]

        response = client.get(f"/user/progress/{USER_ID}")
        body = response.json()
        assert sorted(body["completed_lessons"]) == ["1.1.1", "1.1.2"]
        assert body["average_wpm"] == 40.0
        assert body["average_accuracy"] == 95.0

    def test_only_verified_attempts_are_counted(self, client, authed):
        select = authed.table.return_value.select.return_value
        chain = select.eq.return_value.eq.return_value
        chain.order().order().range().execute.return_value = MagicMock(data=[], count=0)

        client.get(f"/user/progress/{USER_ID}")

        select.eq.assert_called_once_with("user_id", USER_ID)
        select.eq.return_value.eq.assert_called_once_with("verified", True)

    def test_progress_reads_all_pages(self, client, authed):
        query = authed.table.return_value.select.return_value.eq.return_value.eq.return_value
        pages = query.order.return_value.order.return_value.range
        pages.return_value.execute.side_effect = [
            MagicMock(count=2, data=[{"lesson_id": "a", "wpm": 30, "accuracy": 80}]),
            MagicMock(count=None, data=[{"lesson_id": "b", "wpm": 40, "accuracy": 90}]),
        ]
        response = client.get(f"/user/progress/{USER_ID}")
        assert response.json() == {
            "completed_lessons": ["a", "b"],
            "average_wpm": 35,
            "average_accuracy": 85,
        }
        assert pages.call_args_list == [call(0, 999), call(1, 1000)]


class TestLessons:
    LESSON = {
        "id": "1.1.1",
        "title": "Right Hand Vowels",
        "description": "Start with the four basic vowels",
        "phase": "foundation",
        "unit": 1,
        "lesson_number": 1,
        "difficulty": 1,
        "order_index": 0,
        "content_json": {"targetText": "ㅗ ㅓ", "instructions": "", "focusKeys": []},
    }

    def test_lessons_are_public_and_ordered(self, client, mock_db):
        chain = mock_db.table.return_value.select.return_value.order.return_value
        chain.execute.return_value.data = [self.LESSON]

        response = client.get("/lessons")
        assert response.status_code == 200
        assert response.json()[0]["id"] == "1.1.1"
        mock_db.table.return_value.select.return_value.order.assert_called_once_with(
            "order_index"
        )

    def test_one_broken_lesson_does_not_hide_valid_lessons(self, client, mock_db):
        chain = mock_db.table.return_value.select.return_value.order.return_value
        chain.execute.return_value.data = [
            {**self.LESSON, "id": "invalid", "content_json": {}},
            {**self.LESSON, "description": None},
        ]
        response = client.get("/lessons")
        assert response.status_code == 200
        assert [row["id"] for row in response.json()] == ["1.1.1"]

    def test_invalid_target_has_controlled_error(self, client, mock_db):
        chain = mock_db.table.return_value.select.return_value.order.return_value
        chain.execute.return_value.data = [
            {**self.LESSON, "content_json": {"targetText": " "}}
        ]
        response = client.get("/lessons")
        assert response.status_code == 500
        assert response.json() == {"detail": "Failed to fetch lessons"}


class TestRecordAttempt:
    PAYLOAD = {
        "lesson_id": "1.1.1",
        "start_time": 1_000,
        "end_time": 61_000,
        "total_keystrokes": 100,
        "error_count": 5,
    }

    def test_requires_auth(self, client, mock_db):
        assert client.post("/attempts", json=self.PAYLOAD).status_code == 401

    def test_user_id_comes_from_token_not_body(self, client, authed):
        insert = authed.table.return_value.insert
        insert.return_value.execute.return_value.data = [{"id": 1}]

        # a spoofed user_id in the body must be ignored
        response = client.post("/attempts", json={**self.PAYLOAD, "user_id": OTHER_ID})
        assert response.status_code == 200

        inserted = insert.call_args.args[0]
        assert inserted["user_id"] == USER_ID

    def test_computes_and_stores_derived_metrics(self, client, authed):
        insert = authed.table.return_value.insert
        insert.return_value.execute.return_value.data = [{"id": 1}]

        response = client.post("/attempts", json=self.PAYLOAD)
        assert response.status_code == 200
        assert response.json()["status"] == "success"

        inserted = insert.call_args.args[0]
        assert inserted["wpm"] == 20
        assert inserted["accuracy"] == 95.0
        assert inserted["duration_seconds"] == 60.0
        assert inserted["verified"] is True

    def test_rejects_invalid_timing(self, client, authed):
        bad = {**self.PAYLOAD, "end_time": 500}
        assert client.post("/attempts", json=bad).status_code == 422

    def test_missing_insert_result_is_not_success(self, client, authed):
        authed.table.return_value.insert.return_value.execute.return_value.data = []
        response = client.post("/attempts", json=self.PAYLOAD)
        assert response.status_code == 500
        assert response.json() == {"detail": "Failed to save attempt"}

    def test_inconsistent_counts_never_reach_database(self, client, authed):
        response = client.post("/attempts", json={**self.PAYLOAD, "error_count": 101})
        assert response.status_code == 422
        authed.table.assert_not_called()


def submission():
    return {
        **TestRecordAttempt.PAYLOAD,
        "client_submission_id": "4efe92a5-98bc-44a4-9130-b93afda280b0",
        "target_sha256": "a" * 64,
        "mapping_version": "two-set-v1",
        "scoring_version": "attempted-v1",
        "mode": "lesson",
        "hint_mode": "keys",
        "hints_used": True,
        "strokes": {"ㅗ": {"correct": 12, "errors": 3}},
        "unattributed": {"correct": 83, "errors": 2},
    }


def test_submission_requires_auth(client, mock_db):
    assert client.post("/v2/attempts", json=submission()).status_code == 401


@pytest.mark.parametrize(
    "changes",
    [
        {"user_id": OTHER_ID},
        {"error_count": 6},
        {"unattributed": {"correct": 1, "errors": 0}},
        {"client_submission_id": "bad"},
        {"mode": "assessment"},
        {"hints_used": False},
        {"scoring_version": "unknown"},
        {"raw_text": "test"},
    ],
)
def test_bad_submission(client, authed, changes):
    assert (
        client.post("/v2/attempts", json={**submission(), **changes}).status_code == 422
    )
    authed.rpc.assert_not_called()


@pytest.mark.parametrize(
    "result,code",
    [("success", 200), ("conflict", 409), ("invalid", 422), ("broken", 503)],
)
def test_rpc_contract(client, authed, result, code):
    authed.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        TestLessons.LESSON
    ]
    authed.rpc.return_value.execute.return_value.data = {
        "status": result,
        "verified": True,
        "id": "abc",
        "client_submission_id": submission()["client_submission_id"],
    }
    response = client.post("/v2/attempts", json=submission())
    assert response.status_code == code
    name, params = authed.rpc.call_args.args
    assert name == "record_submission"
    assert params["p_valid"] and params["p_user"] == USER_ID
    assert params["p_score"]["wpm"] == 20
    assert params["p_body"] == submission()


def test_unexpected_key_fails_validation(client, authed):
    authed.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {"content_json": {"targetText": "아"}}
    ]
    authed.rpc.return_value.execute.return_value.data = {"status": "invalid"}
    assert client.post("/v2/attempts", json=submission()).status_code == 422
    assert not authed.rpc.call_args.args[1]["p_valid"]


def test_readiness(client, mock_db):
    query = mock_db.table.return_value.select.return_value.limit.return_value.execute
    query.return_value.data = [{"id": "one"}]
    assert client.get("/ready").status_code == 200
    query.side_effect = ValueError("sensitive")
    response = client.get("/ready")
    assert response.status_code == 503 and "sensitive" not in response.text


def test_private_diagnostics(client, authed, caplog):
    with caplog.at_level("INFO", logger="uvicorn.error"):
        response = client.get(
            f"/user/progress/{OTHER_ID}", headers={"Authorization": "Bearer private"}
        )
    assert response.headers["x-request-id"] in caplog.text
    assert response.headers["cache-control"] == "private, no-store"
    assert "private" not in caplog.text and OTHER_ID not in caplog.text


def test_shared_save_budget(client, authed, monkeypatch):
    from app import operations

    budget = operations.WriteBudget(1)
    monkeypatch.setattr("app.main.writes", budget)
    monkeypatch.setattr(operations, "monotonic", lambda: 1)
    budget.check(USER_ID)
    budget.check(OTHER_ID)
    for path, body in [
        ("/attempts", TestRecordAttempt.PAYLOAD),
        ("/v2/attempts", submission()),
    ]:
        response = client.post(path, json=body)
        assert response.status_code == 429 and "Retry-After" in response.headers
    monkeypatch.setattr(operations, "monotonic", lambda: 62)
    budget.check(USER_ID)


def test_dashboard_requires_auth(client, mock_db):
    assert client.get("/v2/me/dashboard").status_code == 401
    mock_db.table.assert_not_called()


def test_dashboard_uses_token_owner_and_pages(client, authed):
    from uuid import uuid4

    select = authed.table.return_value.select.return_value
    query = select.eq.return_value.eq.return_value.not_.is_.return_value.order.return_value.order.return_value

    def row():
        return dict(
            verified=True,
            submission=dict(submission(), client_submission_id=str(uuid4())),
        )

    query.range.return_value.execute.side_effect = [
        MagicMock(count=2, data=[row()]),
        MagicMock(data=[row()]),
    ]
    response = client.get("/v2/me/dashboard?user_id=" + OTHER_ID)
    assert select.eq.call_args_list == [call("user_id", USER_ID)] * 2
    assert query.range.call_args_list == [call(0, 249), call(1, 250)]
    assert response.json()["attempts"] == 2
    assert response.json()["skills"]["ㅗ"]["overall"]["observations"] == 30
    assert (
        "client_submission_id" not in response.text
        and "target_sha256" not in response.text
    )


def test_dashboard_rejects_partial_history(client, authed):
    query = authed.table.return_value.select.return_value.eq.return_value.eq.return_value.not_.is_.return_value.order.return_value.order.return_value
    query.range.return_value.execute.return_value = MagicMock(count=1, data=[])
    assert client.get("/v2/me/dashboard").status_code == 503


def assessment():
    import hashlib

    from app.activities import PASSAGES

    text = PASSAGES["garden-1"][1]
    return dict(
        submission(),
        mode="assessment",
        scoring_version="fixed-v1",
        lesson_id="garden-1",
        hint_mode="off",
        hints_used=False,
        start_time=1000,
        end_time=61000,
        strokes={},
        target_sha256=hashlib.sha256(text.encode()).hexdigest(),
        unattributed={"correct": 95, "errors": 5},
    )


def test_fixed_passage(client, authed):
    from uuid import uuid4

    from app.curriculum import strokes
    from app.mastery import dashboard

    body = assessment()
    for changes in [
        dict(hints_used=True),
        dict(end_time=9999),
        dict(target_sha256="a" * 64),
        dict(error_count=11, unattributed=dict(correct=89, errors=11)),
    ]:
        assert (
            client.post("/v2/activities", json={**body, **changes}).status_code == 422
        )
    authed.rpc.assert_not_called()
    authed.rpc.return_value.execute.return_value.data = dict(
        status="success",
        client_submission_id=body["client_submission_id"],
        verified=True,
        id="abc",
    )
    assert client.post("/v2/activities", json=body).status_code == 200
    assert authed.rpc.call_args.args[1]["p_user"] == USER_ID
    facts = [
        dict(
            verified=True,
            submission=dict(body, client_submission_id=str(uuid4()), end_time=end),
        )
        for end in [61000, 31000, 51000]
    ]
    report = dashboard(facts)
    text = client.get("/v2/activities/garden-1").json()["targetText"]
    assert report["records"][0]["wpm"] == round(len(strokes(text)) * 12 / 30)
    assert report["attempts"] == 0 and not report["skills"]
    assert client.get("/v2/activities/unknown").status_code == 404


def test_adaptive_receipt(client, authed):
    from hashlib import sha256

    from app.review import generate

    item = generate("ㄲ", {"ㄲ"}, 0)
    body = dict(
        submission(),
        mode="adaptive",
        lesson_id=item["id"],
        target_sha256=sha256(item["targetText"].encode()).hexdigest(),
        strokes={"ㄲ": {"correct": 12, "errors": 3}},
    )
    authed.rpc.return_value.execute.return_value.data = dict(
        status="success",
        client_submission_id=body["client_submission_id"],
        verified=True,
        id="saved",
    )
    assert client.post("/v2/activities", json=body).status_code == 200
    assert (
        client.post("/v2/activities", json=dict(body, lesson_id="bad")).status_code
        == 422
    )
    assert (
        client.post(
            "/v2/activities", json=dict(body, target_sha256="0" * 64)
        ).status_code
        == 422
    )
    authed.rpc.return_value.execute.return_value.data = {"status": "conflict"}
    assert client.post("/v2/activities", json=body).status_code == 409
