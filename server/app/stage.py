"""Operator command to stage one reviewed candidate. Never updates public lessons."""

import argparse
import json
import os

import psycopg
from psycopg.types.json import Jsonb

from .curriculum import ROOT, read_rows, validate


def stage(db: psycopg.Connection, checksum: str) -> int:
    rows = read_rows(ROOT / "v2.csv")
    plan = json.loads((ROOT / "progression.json").read_text())
    manifest = validate(rows, plan)
    if checksum != manifest["sha256"] or manifest != json.loads(
        (ROOT / "manifest.json").read_text()
    ):
        raise ValueError("Review the current curriculum checksum before staging")
    version = plan["version"]
    with db.transaction():
        added = db.execute(
            """
            insert into curriculum.versions(version_id,checksum,progression)
            values (%s,%s,%s) on conflict (version_id) do nothing
        """,
            (version, checksum, Jsonb(plan)),
        ).rowcount
        if added:
            with db.cursor() as cursor:
                cursor.executemany(
                    """
                    insert into curriculum.lesson_revisions(version_id,lesson_id,order_index,lesson)
                    values (%s,%s,%s,%s)
                """,
                    [(version, r["id"], r["order_index"], Jsonb(r)) for r in rows],
                )
        header = db.execute(
            "select checksum,progression from curriculum.versions where version_id=%s",
            (version,),
        ).fetchone()
        stored = db.execute(
            """
            select lesson_id,order_index,lesson from curriculum.lesson_revisions
            where version_id=%s order by order_index
        """,
            (version,),
        ).fetchall()
        if header != (checksum, plan) or stored != [
            (r["id"], r["order_index"], r) for r in rows
        ]:
            raise ValueError("Version differs from stored snapshot. Use a new version.")
    return len(rows) if added else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--confirm-checksum", required=True)
    parser.add_argument("--confirm-database", required=True, help="host:port/database")
    args = parser.parse_args()
    with psycopg.connect(os.environ["CURRICULUM_STAGING_DSN"]) as db:
        if args.confirm_database != f"{db.info.host}:{db.info.port}/{db.info.dbname}":
            raise SystemExit("Staging destination does not match confirmation")
        print("New revisions staged", stage(db, args.confirm_checksum))
