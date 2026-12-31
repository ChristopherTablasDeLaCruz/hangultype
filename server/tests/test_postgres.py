"""Run only against an empty, disposable hangultype_test database."""

import hashlib
import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg.types.json import Jsonb

from app.curriculum import ROOT
from app.stage import stage


def test_atomic_receipts():
    dsn = os.getenv("HANGULTYPE_TEST_DSN")
    if not dsn:
        pytest.skip("No disposable PostgreSQL configured")
    with psycopg.connect(dsn, autocommit=True) as db:
        assert db.info.dbname == "hangultype_test"
        assert db.execute("select to_regclass('public.attempts')").fetchone() == (None,)
        db.execute("""
            create role anon;
            create role authenticated;
            create role service_role;
            create table lessons(id text primary key, content_json jsonb not null);
            create table attempts(
              id uuid primary key default gen_random_uuid(), user_id uuid not null,
              lesson_id text not null references lessons, wpm integer not null,
              accuracy numeric(5,2) not null, duration_seconds numeric(8,2) not null,
              verified boolean not null, created_at timestamptz default now()
            );
            grant select,update on lessons to service_role;
            grant select,insert on attempts to service_role;
            insert into lessons values ('one','{"targetText":"아"}');
            insert into attempts values (default,gen_random_uuid(),'one',20,90,10,true);
        """)
        db.execute(Path("migrations/001_submissions.sql").read_text())
        db.execute(Path("migrations/003_dashboard.sql").read_text())
        db.execute(Path("migrations/004_activities.sql").read_text())
        assert db.execute(
            "select count(*) from attempts where submission is null"
        ).fetchone() == (1,)
        for role in ["anon", "authenticated"]:
            assert db.execute(
                "select has_function_privilege(%s,'record_submission(uuid,jsonb,jsonb,boolean)','execute')",
                (role,),
            ).fetchone() == (False,)
        db.execute(Path("migrations/002_curriculum_staging.sql").read_text())
        checksum = json.loads((ROOT / "manifest.json").read_text())["sha256"]
        with pytest.raises(ValueError, match="checksum"):
            stage(db, "wrong")
        assert stage(db, checksum) == 150
        assert stage(db, checksum) == 0
        assert db.execute("select count(*) from public.lessons").fetchone() == (1,)
        db.execute("update curriculum.versions set checksum=repeat('0',64)")
        with pytest.raises(ValueError, match="new version"):
            stage(db, checksum)
        user = uuid4()
        payload = dict(
            lesson_id="one",
            client_submission_id=str(uuid4()),
            target_sha256=hashlib.sha256("아".encode()).hexdigest(),
            strokes={"ㅇ": {"correct": 1, "errors": 0}},
        )
        score = dict(wpm=24, accuracy=100, duration_seconds=1, verified=True)

        def submit(actor, body=payload, metrics=score):
            with psycopg.connect(dsn) as conn:
                conn.execute("set role service_role")
                return conn.execute(
                    "select record_submission(%s,%s,%s,true)",
                    (actor, Jsonb(body), Jsonb(metrics)),
                ).fetchone()[0]

        with ThreadPoolExecutor(8) as pool:
            receipts = list(pool.map(submit, [user] * 12))
        assert receipts[0]["status"] == "success"
        assert all(r == receipts[0] for r in receipts)
        assert submit(user, {**payload, "error_count": 1})["status"] == "conflict"
        assert submit(uuid4())["id"] != receipts[0]["id"]
        assert (
            submit(uuid4(), {**payload, "target_sha256": "0" * 64})["status"]
            == "invalid"
        )
        with pytest.raises(psycopg.errors.NumericValueOutOfRange):
            submit(uuid4(), payload, {**score, "accuracy": 1000})
        assert db.execute(
            "select count(*) from attempts where submission is not null"
        ).fetchone() == (2,)
        verify_api_retry(db, payload)
        verify_activity(db, user, payload)
        verify_staging_review(db)
        db.execute("update lessons set content_json='{}'")
        assert submit(user) == receipts[0]


def verify_api_retry(db, payload):
    """Exercise FastAPI through the SQL transaction with simulated Supabase transport."""
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    from fastapi.testclient import TestClient

    from app.dependencies import get_supabase
    from app.main import app

    adapter = MagicMock()
    owner = uuid4()
    adapter.auth.get_user.return_value.user.id = str(owner)
    adapter.table.return_value.select.return_value.eq.return_value.execute.return_value.data = [
        {"content_json": {"targetText": "아"}}
    ]
    receipts = []

    def rpc(name, params):
        if name == "record_activity":

            def save_activity():
                receipt = db.execute(
                    "select record_activity(%s,%s,%s)",
                    (params["p_user"], Jsonb(params["p_body"]), params["p_verified"]),
                ).fetchone()[0]
                return SimpleNamespace(data=receipt)

            return SimpleNamespace(execute=save_activity)
        assert name == "record_submission"

        def execute():
            receipt = db.execute(
                "select record_submission(%s,%s,%s,%s)",
                (
                    params["p_user"],
                    Jsonb(params["p_body"]),
                    Jsonb(params["p_score"]),
                    params["p_valid"],
                ),
            ).fetchone()[0]
            receipts.append(receipt)
            if len(receipts) == 1:
                raise TimeoutError("response lost after commit")
            return SimpleNamespace(data=receipt)

        return SimpleNamespace(execute=execute)

    adapter.rpc.side_effect = rpc
    body = dict(
        payload,
        mode="lesson",
        hint_mode="off",
        hints_used=False,
        mapping_version="two-set-v1",
        scoring_version="attempted-v1",
        start_time=1000,
        end_time=2500,
        total_keystrokes=2,
        error_count=0,
        unattributed={"correct": 1, "errors": 0},
    )
    app.dependency_overrides[get_supabase] = lambda: adapter
    try:
        with TestClient(app, headers={"Authorization": "Bearer test"}) as client:
            assert client.post("/v2/attempts", json=body).status_code == 503
            assert client.post("/v2/attempts", json=body).json()["data"] == receipts[0]
            assert (
                client.post(
                    "/v2/attempts", json=dict(body, hints_used=True)
                ).status_code
                == 409
            )
            verify_review_loop(client, db, adapter, owner, body)
        assert db.execute(
            "select count(*) from attempts where user_id=%s", (owner,)
        ).fetchone() == (5,)
    finally:
        del app.dependency_overrides[get_supabase]


def verify_staging_review(db):
    report = Path("checks/staging.sql").read_text()
    assert db.execute(report).fetchall() == [
        ("Row security disabled on public.attempts",)
    ]
    with db.transaction(force_rollback=True):
        db.execute("alter table attempts enable row level security")
        assert db.execute(report).fetchall() == []
        db.execute("grant insert(submission) on attempts to authenticated")
        db.execute("grant usage on schema curriculum to anon")
        db.execute("grant select(submission) on practice_facts to anon")
        db.execute("grant update on activity_attempts to authenticated")
        db.execute(
            "grant execute on function record_activity(uuid,jsonb,boolean) to anon"
        )
        db.execute("revoke insert on activity_attempts from service_role")
        # PostgreSQL's default collation varies between local and CI clusters.
        assert sorted(db.execute(report).fetchall()) == [
            ("Service role missing insert on public.activity_attempts",),
            ("anon can access curriculum staging",),
            ("anon can access public.practice_facts",),
            ("anon can execute record_activity",),
            ("authenticated can access public.activity_attempts",),
            ("authenticated has direct attempt write privileges",),
        ]


def verify_activity(db, user, payload):
    for role in ["anon", "authenticated"]:
        assert db.execute(
            "select has_table_privilege(%s,'public.practice_facts','select'),has_function_privilege(%s,'public.record_activity(uuid,jsonb,boolean)','execute')",
            (role, role),
        ).fetchone() == (False, False)
    with db.transaction():
        db.execute("set local role service_role")

        def save(body):
            return db.execute(
                "select public.record_activity(%s,%s,true)", (user, Jsonb(body))
            ).fetchone()[0]

        body = dict(payload, mode="assessment", client_submission_id=str(uuid4()))
        assert save(body) == save(body)
        assert save(dict(body, mode="adaptive"))["status"] == "conflict"
        assert db.execute(
            "select count(*) from public.practice_facts where user_id=%s", (user,)
        ).fetchone() == (2,)
        assert db.execute(
            "select count(*) from public.attempts where user_id=%s", (user,)
        ).fetchone() == (1,)


def verify_review_loop(client, db, adapter, owner, body):
    """Read real saved facts through a single-page PostgREST stand-in."""
    from collections import Counter
    from types import SimpleNamespace

    from app.curriculum import strokes

    def fetch():
        assert adapter.table.call_args.args == ("practice_facts",)
        assert query.eq.call_args.args == ("user_id", str(owner))
        rows = db.execute(
            """select to_jsonb(f) from practice_facts f
               where user_id=%s and verified order by created_at,id""",
            (owner,),
        ).fetchall()
        return SimpleNamespace(count=len(rows), data=[r[0] for r in rows])

    query = adapter.table.return_value.select.return_value
    page = query.eq.return_value.eq.return_value.not_.is_.return_value
    page.order.return_value.order.return_value.range.return_value.execute.side_effect = fetch
    for _ in range(4):
        lesson = dict(body, client_submission_id=str(uuid4()))
        assert client.post("/v2/attempts", json=lesson).status_code == 200

    def dashboard():
        return client.get("/v2/me/dashboard").raise_for_status().json()

    def finish(identifier):
        task = client.get(f"/v2/activities/{identifier}").raise_for_status().json()
        text = task["targetText"]
        keys = Counter(strokes(text))
        attempt = dict(
            body,
            lesson_id=identifier,
            mode=task["mode"],
            client_submission_id=str(uuid4()),
            target_sha256=hashlib.sha256(text.encode()).hexdigest(),
            scoring_version="fixed-v1"
            if task["mode"] == "assessment"
            else "attempted-v1",
            strokes={key: dict(correct=n, errors=0) for key, n in keys.items()},
            unattributed=dict(correct=0, errors=0),
            total_keystrokes=sum(keys.values()),
            start_time=86400000,
            end_time=86430000,
        )
        receipt = client.post("/v2/activities", json=attempt).raise_for_status().json()
        assert client.post("/v2/activities", json=attempt).json() == receipt

    item = dashboard()["review"]["items"][0]
    assert item["key"] == "ㅇ" and item["observations"] == 5
    finish(item["id"])
    finish("garden-1")
    summary = dashboard()
    review = summary["review"]["items"][0]
    assert review["reviews"] == 1 and review["due"] == "1970-01-03"
    assert summary["attempts"] == 5
    assert summary["skills"]["ㅇ"]["overall"]["attempts"] == 6
    assert [record["wpm"] for record in summary["records"]] == [21]
    assert db.execute(
        "select count(*) from activity_attempts where user_id=%s", (owner,)
    ).fetchone() == (2,)
