# HangulType v2 rollout

The candidate in `v2.csv` comes from the local `hangultype-curriculum-v2.csv` export with LF line endings. It contains 150 lessons in 24 units across five phases. The public API still serves the existing Supabase catalog. No live import is implied by this file.

## Try the curriculum locally

From `server/`, run the following.

```sh
uv sync --dev --locked
uv run python -m app.curriculum
uv run uvicorn app.preview:app --host 127.0.0.1 --port 8000
```

In another terminal, from `client/` with npm dependencies installed, run the guest preview.

```sh
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy \
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 \
NEXT_PUBLIC_GUEST_PREVIEW=true \
npm run dev -- -H 127.0.0.1
```

Visit [the lesson path](http://127.0.0.1:3000/lessons). The preview exposes lesson reads and a synthetic [dashboard](http://127.0.0.1:3000/profile/demo) calculated from 24 sample attempts. Leave NEXT_PUBLIC_GUEST_PREVIEW unset in production. Use guest practice. For regular development restart with the normal client configuration and `app.main:app`.

## Review changes before staging (F01, B01)

- Unit headings come from `unitTitles` in `progression.json`, keyed by phase and unit. The preview supplies `content_json.unitTitle` from this map. Include it when publishing the staged version. Older catalogs without titles show only the unit number and lesson count.
- `progression.json` declares first-use strokes separately from focus. Space is assumed known. Each target may use previously introduced strokes plus its own new ones. A focus key may reinforce earlier learning. The review list covers remaining strokes. The two lists must be disjoint and together cover the target.
- Targets use trimmed NFC text. Two-set shifted letters count once. Compound vowels and finals expand into two keys. Spaces, digits and punctuation count individually. The manifest checks full targets before practice wraps lines. Practice can omit a space at a line break.
- IDs encode phase, unit and lesson. Ordering is contiguous. Difficulty may decrease at the four specified transitions. These declarations reflect the candidate and still need pedagogical review.
- Run `uv run python -m app.curriculum --against /path/to/lessons.csv` from `server/` for a deterministic comparison with a fresh export. Review all additions, metadata changes, retained IDs and revisions. A local 43-row example had 35 IDs needing revision and 8 retained IDs. It is not a production inventory.
- For an intentional revision, edit the source and progression, increment the version, run `uv run python -m app.curriculum --write-manifest` and review the diff. Vitest compares every stroke digest with the actual client engine.

## Check typing hints

From `client/`, run `npm test` to replay each lesson with simulated Korean 2-Set input. The tests check line breaks, key and finger prompts, both Shift states, early composition endings, separated letters, Backspace and completion.

Run `EXHAUSTIVE_HINTS=1 npm test -- src/utils/typing/curriculum.test.ts` to try every other supported stroke and undo it at each step. For native keyboard testing, try 까치 in 2.3.1, 과 in 2.4.1 and 앉 in 2.5.1. Check both continuous typing and committing a partial block before the next key.

## Database steps (B01–B03)

Before any shared-environment change, confirm the destination and backup, compare the actual tables with the root README, and review RLS, grants, schema exposure and lock time. Test on a disposable clone first. Apply each SQL file once in a transaction as written. They are independent.

**Staging** uses `server/migrations/002_curriculum_staging.sql`. Keep the curriculum schema private. Set `CURRICULUM_STAGING_DSN` through the operator environment. From `server/` with dev dependencies, run the following only for a reviewed destination and manifest.

```sh
uv run python -m app.stage --confirm-database 'host:5432/database' --confirm-checksum '<reviewed SHA-256>'
```

Staging inserts a version and its snapshots together, reads everything back and rolls back on mismatch. Identical replays add zero rows. Existing versions cannot be overwritten by the command. To abandon a candidate, leave its snapshots unreferenced. Publication is a separate decision. Assign new IDs or preserve revision references for changed goals and targets before switching catalogs. Never replace the targets under historical completions.

**Staging privilege review** follows migrations 001, 002 and 004. Run [the read-only report](../server/checks/staging.sql) in a reviewed staging SQL session. Investigate each returned row. Grants alone cannot establish effective access under row policies. Verify with two different signed-in test accounts and an anonymous client. Each account should see only its own dashboard and attempts. Confirm no browser role can write attempts or invoke the submission RPC directly. Retry the same submission after a lost response, verify one receipt, and check that changing its contents produces a conflict. Check legacy progress before enabling the client flag.

**Activity records and dashboards** require [004](../server/migrations/004_activities.sql) after 001 and before updating the API, even when the client flag is off. Verify that only the service role among API roles can read the combined `practice_facts` view or invoke `record_activity`. Check that the API filters by the authenticated owner. Test a fixed passage and a due review twice with identical submission IDs. Expect one record per submission, one schedule change and no new lesson completions. Keep the view and activity rows during client rollback.

**Retryable saves** use `server/migrations/001_submissions.sql`. Check that only the service role can run the RPC through PostgREST, that it can read and lock lessons, and that it can read and insert attempts. Ensure browser roles cannot write attempts directly. Confirm the schema cache sees the function. Deploy the API first. Test authenticated saves, replays, progress and the original endpoint against staging before building the client with `NEXT_PUBLIC_ATTEMPTS_V2=true` on HTTPS or localhost. The default remains legacy saving.

- `POST /v2/attempts` requires a bearer token. The API derives the owner, accuracy, duration, WPM and plausibility flag. The client sends a UUIDv4, lesson ID, SHA-256 of the original UTF-8 target, aggregate metrics, lesson mode, hint use, final hint setting and versioned counts. A given user and UUID receive the same original receipt on retry. Changed validated content returns 409. Stale targets or invalid evidence return 422. An unconfirmed database result returns 503.
- The attempt and bounded evidence share a row. This avoids a second write or a projection before mastery rules exist. Only single appended strokes at a valid matching position are attributed. Merged edits, uncertain replacements and layout errors stay in the totals. Counts describe expected strokes. They cannot establish physical finger use or independent mastery. The first guided intro counts as help even when the learner switches hints off. Hint preferences last for the browser tab.
- The client queues signed-in summaries in local storage before sending. No typed passage, actual wrong key, token or event stream is queued. Local data can be visible to people sharing a browser profile. The result screen can retry. Visiting the catalog or reconnecting there retries up to five entries for the current account and purges entries older than seven days. Acknowledgment and permanent rejections remove entries. Blocked storage limits retries to the current run. Guest, immediate missed-character review and warm-up scores stay out of the queue.
- Roll back by disabling the client flag and rebuilding. Keep the v2 API available for older clients and pending receipts. Retain the additive columns, unique constraint and snapshots. Never replay an uncertain v2 save against the legacy route. If database recovery is required, restore a backup into an isolated database and reconcile receipts by owner and UUID before cutover.

## Verification and remaining checks

Run `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build` in the client. Run `uv run ruff check app tests`, `uv run mypy app` and `uv run pytest -q --cov=app --cov-fail-under=85` in the server. CI supplies an empty PostgreSQL cluster with a database named `hangultype_test` using `HANGULTYPE_TEST_DSN`. The integration test creates test roles and tables and requires a fresh cluster per run. Without the DSN that test skips.

Browser baseline with simulated entry verified the first guest recommendation, focus, finger cue, requested hint, completion and next lesson link. Native composition and novice success remain unmeasured. Run the following on macOS Korean 2-Set, Windows Korean IME, iOS and Android, recording device, browser, input method and outcome. Each row is pending native testing.

| Exercise | Expected result |
| --- | --- |
| Switch from English, try ㅏ and ㅣ, then type 아이 | Layout warning clears and composition stays editable |
| Type 과, 닭, 읽, 일기 and shifted ㄲ | Partial blocks and resegmentation avoid double counting |
| Delete part of a compound, correct a mistake, use Enter and Finish line | Exactly one completion, with no accidental next action |
| Open help, change hints, restore focus and switch apps mid-composition | No lost or duplicated input, and hints can be restored |
| Paste and drop, then retry normally | Detected paste and drop stay practice-only |
| Use keyboard navigation, a screen reader, zoom, reduced motion and a small screen | Controls remain accessible and errors have text cues |

For a beginner session, observe whether the learner enables Korean, completes the first lesson and finds the next activity without coaching. Record aggregate outcomes and trouble spots with consent. Collect no raw keystrokes. Defer persistent mastery and assessment claims until native attribution and learning thresholds are validated.
