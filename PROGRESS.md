# HangulType delivery progress

**M1 is in validation. M2, M3 and the M4 daily review loop are implemented locally. M5 is in progress.** The 150-lesson candidate is available in the local guest preview. M2 saves are implemented behind a flag. The public catalog and default save path remain unchanged.

This tracker uses the milestone and feature IDs from the product and backend design draft. A feature that works locally can still have release checks open.

## M1 · Learning foundations

| ID | Working locally | Remaining |
| --- | --- | --- |
| F01 | [150 lessons in 24 units](curriculum/), separate introduction and review metadata, validation including duplicate introductions and stale difficulty exceptions, version manifest, import comparison and read-only preview | Review curriculum content and compare against a current catalog export. Resolve changed lesson IDs and historical progress before publication. |
| F02 | [Automated replay](client/src/utils/typing/curriculum.test.ts) runs exhaustively in CI and covers every practice line, Shift, broken composition, recovery and completion. Quoted words stay together. | Run the [native input and accessibility checklist](curriculum/README.md#verification-and-remaining-checks) on macOS, Windows, iOS and Android. |
| F03 | [Unit path](client/src/utils/typing/path.ts) uses unit titles, completion counts and a next activity even when progress is unavailable. | Check real account histories against the revised catalog. Distinguish mastery from completion once M3 has evidence. |
| F04 | Keyboard setup, home row, transparent moving hands, finger directions and both Shift keys | Observe first-time learners and verify guidance with assistive technology and mobile keyboards. |
| F05 | [Beginner session script, scoring and device matrix](curriculum/BASELINE.md) | Run consented sessions. Record how many beginners enable Korean input, finish lesson one and find the next activity without coaching. |
| B01 | Separate curriculum, staging and submission modules, [additive SQL migrations](server/migrations/) [read-only staging privilege report](server/checks/staging.sql) and rollback guidance | Review the actual schema, grants, row policies, backups and recovery plan in staging. |
| B04 | [CI configuration](.github/workflows/ci.yml) checks curriculum, types, lint, formatting, coverage and disposable PostgreSQL tests. | Confirm hosted CI and add end-to-end browser coverage for sign-in, navigation and retry. |

## M2 · Reliable learning data

| ID | Working locally | Remaining |
| --- | --- | --- |
| B02 | Authenticated v2 endpoint, atomic receipt per user and UUID, conflict detection and [account-specific retries](client/src/lib/submissions.ts). Legacy saving remains the default. | Test signed-in saves, lost responses, reconnects, ownership and legacy progress through staging Supabase before enabling v2. |
| B03 | Expected-stroke counts, unattributed edits, hint use and scoring versions. The client omits raw input. | Compare counts with native keyboard behavior. Define higher-level skills and how much evidence supports a mastery judgment. |
| B09 | Request IDs and route-template timing logs, raw access logs disabled in the Procfile, private responses, catalog readiness at `/ready`, 60 saves per account per minute per worker | Check deployment-wide limits, alerting and latency under load. |

## M3 · Mastery and measurement

- F07 Migration 004 adds owner-scoped activity receipts and a service-only replay view. Apply it after 001 before deploying the new dashboard API. Assessments and adaptive reviews do not count as completed lessons.
- Fixed-v1 records use required two-set strokes × 12 divided by elapsed seconds, rounded to whole WPM. Four immutable passages have separate bests. Eligibility requires at least 10 seconds, 90% unrounded accuracy, no help and a plausible attempt. These are provisional rules.

- F08 My Stats shows completion by phase and leaves averages blank before the first score. Explore the [local sample dashboard](http://127.0.0.1:3000/profile/demo) with 24 synthetic attempts. The signed-in view adds an interactive keyboard, independent sample counts, targeted lesson links and speed or accuracy history when v2 saves are enabled. A separate retry keeps summary stats available if the dashboard request fails.

- B08 `GET /v2/me/dashboard` replays paginated, owner-scoped attempts and returns stroke evidence plus the last ten eligible lesson results. Apply migrations 001 and 004 first. The staging report checks both activity storage and the replay view. Optional index 003 runs outside a transaction. Profile full-history query cost before general rollout.

- B05 [stroke-v1](server/app/mastery.py) rebuilds key levels from verified v2 facts in save order. Each key uses its latest 20 attempts with attributable observations. A missing key means no evidence. No lesson completion or historical average grants mastery.
- Proficiency requires 20 observations in two or more attempts with 90% accuracy. Mastery also requires 20 independent observations at 95% across three or more attempts on two UTC practice days. Days use reported completion time. Two consecutive weak results below the qualifying level can lower the current level one step. The best level remains visible.
- These draft thresholds need learner validation. Mastery covers strokes. Compound blocks still need separate evidence. Assessment records are independent of stroke mastery.

## M4 · Personalized practice

- Daily review shows up to three ranked exercises in My Stats, with a shortcut from Lessons for signed-in v2 users. Guests can try the sample plan without saving. If no safe exercise exists the learner can continue with the regular lesson path.

- B07 Schedules are rebuilt from verified saved facts. After five attributable observations, a weak key (below 90%) is due immediately and other keys the next UTC day. Due dates precede low accuracy and stable key order. A due review with two or more observations, at least 90% target accuracy and no hints advances intervals through 1, 3, 7, 14 and 30 days. Guided or weaker reviews return to one day. No second advance on the same UTC day. A missed day alone changes no skill level.

- B06 The versioned [drill bank](server/app/review_v1.json) covers every curriculum stroke. Drills use previously observed strokes plus spacing, rotate deterministically, limit each token to two repetitions and fit one practice line. Keep v1 immutable for replay.

- B10 A follow-up run with four concurrent clients returned 20/20 valid responses at each size. At 24, 250 and 1,000 attempts the respective p95 values were 7.0, 23.5 and 81.2 ms. Throughput was 614.7, 172.9 and 49.2 successful responses per second. This measures in-process FastAPI with simulated storage. Hosted performance and learner improvement are still unknown.

## M5 · Engagement and access

- F09 [Guest progress](client/src/app/guest/page.tsx) is opt-in and local. The latest lesson summary per ID drives resume and unit counts. Guests can erase scores and turn off saving. No typed text, automatic account import or signed-in guest score display. Sample stats live here in preview. Account merge remains open.

- F14 [Writing practice](client/src/app/write/page.tsx) offers three original stories using lesson guidance and an in-memory free typing pad. Neither sends attempts or saves a guest score. The pad keeps its draft when switching modes on the page.

- F12 Goals default to off. Guests with saving enabled and signed-in v2 users can choose 1, 2, 3 or 5 distinct lessons per UTC day. Preferences are browser-local and separated by account. Guest reset removes the guest goal. No streak penalties or notifications.

- F11 My garden displays four static illustrated plants based on saved v2 lessons and best-ever key levels. Unlocks are derived from existing evidence, so a lower current level never removes an earned plant. No new table or motion required.

- F13 Timed assessments suggest a unit from repeated key errors, otherwise syllables, words (90%) or sentences (95%). Requires 20 attributable strokes covering at least half the run, no help or paste, 10 seconds and plausible speed. Provisional, never skips lessons or grants mastery.

- F10 Writing practice has English and Korean message catalogs, accessible mode labels and a language switch that preserves the draft. The selected language follows the story into setup, keyboard and finger hints, error recovery, completion and back to the picker. Shared site navigation, setup help and other activities remain in English. Native review remains open.

## Remaining milestone checks

| Milestone | Remaining work |
| --- | --- |
| M3 · Measurement | F06 supports full, keys-only, on-request and off. Opening Keyboard Help counts as guidance. On-request and off display independent status. Optional fading switches from hands to keys to requests in thirds. The attempt stays guided. Assessments lock hints off. Timed assessments and records (F07) are implemented at `/assessments`. Guests can practice without saving. Validate the passage bank and cutoffs with learners. Recent charts filter by lesson and help level. Longer time windows and assessment calibration remain open. |
| M4 · Personalized practice | Verify the signed-in feedback loop on staging. Measure learning outcomes and hosted service performance under load (B08–B10). Current missed-character review lasts one session. |
| M5 · Access and engagement | Validate goals, rewards and placement with learners. Add opt-in account merge and finish bilingual coverage (F09–F10). Finish deployment and hosted load testing (B10). |
| M6 · Classroom pilot | Confirm partner need and privacy requirements before building roles, assignments, reporting and personalized classroom activities (C01–C04). |

## Verification for candidate v2-candidate.3

- M5 browser checks confirmed guest saving starts off, the sample dashboard displays earned plants and a free typing draft survives language and mode changes. The Korean picker fit a 360-pixel viewport. With simulated text input, 새잎 advanced through both lines, showed Korean finger guidance, focused the result heading and returned to the Korean picker. Guest saving and reset were tested with simulated storage to avoid changing the learner’s preferences.

- The exhaustive client run passed 325 tests. It simulated 348 lines and 16,884 expected strokes with 65 alternative inputs per position. Browser checks covered lessons 2.3.1, 2.4.1, 2.5.1 and 4.2.6. In the sample dashboard, selecting ㄲ displayed 32 of 40 correct, switching to Speed showed WPM, and its practice link opened 2.3.1 with focus on the input. The guest preview marked a 9.2-second passage practice only and opened the recommended ㅓ exercise with a J hint on request. These checks used simulated text input. Native IME testing is still open.
- The local backend run passed 82 tests with 91.70% coverage on a fresh PostgreSQL cluster. It exercised staging replay, concurrent submissions, conflict handling, owner separation and rollback. A FastAPI test with simulated Supabase transport lost the response after SQL commit, retried and confirmed exactly one row. Replaying a due drill and fixed assessment twice through the API produced two activity receipts, one schedule change and one record without adding lesson completions. Hosted Supabase policies still need verification.
- The client build, TypeScript, ESLint, curriculum manifest, Ruff and mypy checks passed. [Reproduction and rollout instructions](curriculum/README.md) include the optional exhaustive run.

## B08 · Local dashboard timings

Run `python -m checks.dashboard` from `server` with development dependencies. The [benchmark](server/checks/dashboard.py) checks each response through FastAPI with synthetic lesson histories and in-memory pages. It discards one warm-up and measures 20 requests per size at one and four concurrent clients. This excludes real authentication, database and network time. The original sequential comparison follows.

| Attempts | Initial median | Initial p95 | Rolling totals median | Rolling totals p95 |
| --- | ---: | ---: | ---: | ---: |
| 24 | 7.4 ms | 8.8 ms | 3.7 ms | 4.2 ms |
| 250 | 25.7 ms | 28.9 ms | 14.1 ms | 14.7 ms |
| 1,000 | 91.0 ms | 95.9 ms | 45.3 ms | 48.9 ms |

Rolling totals avoid recounting each window on every stroke update. A test compares both windows against a full recount after each of 100 attempts. The endpoint still reads the full history. Check hosted query plans and page latency before deciding whether to store incremental summaries.

## F02 · Interface and accessibility

- Practice, assessments and stats use a shared loading status with decorative Korean keycaps. Motion stops automatically and respects reduced-motion preferences. Practice failures retain navigation and retry actions.
- F03 Lessons opens the recommended stage and unit. Stage buttons filter the course, expandable units show completion, and a separate practice area holds warm-ups, assessments and review. Narrow layouts include a jump link.
- F08 Assessment links keep passage names and lengths together. My Stats links focus their destinations after data loads. Review dates and actions reflow on narrow screens.
- F02 Added a skip link, visible mobile navigation labels, stronger input focus and forced-color support. Verified stage selection and skip navigation by keyboard, review focus after loading, and guest layouts on wide and narrow screens. All 314 client tests, production build, lint and types passed. Screen-reader, native device and authenticated checks remain open.
- F08 Moved Explore sample stats to Guest progress, available via Save on this browser or My guest progress on Lessons. More practice now contains only activities.
- B07 The dashboard reports the last saved review’s target evidence, assistance, schedule outcome and next UTC due date. Same-day retries and ambiguous input leave the interval unchanged.
