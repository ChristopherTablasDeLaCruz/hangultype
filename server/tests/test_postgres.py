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
        db.execute("update lessons set content_json='{}'")
        assert submit(user) == receipts[0]
