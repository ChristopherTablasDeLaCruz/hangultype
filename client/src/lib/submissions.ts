import { api, ApiError } from "./api";
import type { Lesson } from "@/types/lesson";
import type { Run } from "@/utils/typing/practice";
import type { HintMode } from "@/components/practice/Hints";

export const reliableSaves = process.env.NEXT_PUBLIC_ATTEMPTS_V2 === "true";

export function counts(run: Run, lesson: Lesson) {
  return {
    lesson_id: lesson.id,
    start_time: run.start,
    end_time: run.end,
    total_keystrokes: run.total,
    error_count: run.errors,
  };
}

export async function submission(
  run: Run,
  lesson: Lesson,
  mode: HintMode,
  hintsUsed: boolean,
) {
  const target = new TextEncoder().encode(
    lesson.sourceTarget ?? lesson.targetText,
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", target));
  const unattributed = { correct: run.total - run.errors, errors: run.errors };
  for (const bucket of Object.values(run.buckets)) {
    unattributed.correct -= bucket.correct;
    unattributed.errors -= bucket.errors;
  }
  return {
    ...counts(run, lesson),
    client_submission_id: crypto.randomUUID(),
    target_sha256: Array.from(digest, (b) =>
      b.toString(16).padStart(2, "0"),
    ).join(""),
    mode: lesson.activity ?? "lesson",
    hint_mode: mode,
    hints_used: hintsUsed,
    mapping_version: "two-set-v1",
    scoring_version:
      lesson.activity === "assessment" ? "fixed-v1" : "attempted-v1",
    strokes: run.buckets,
    unattributed,
  };
}
export type Submission = Awaited<ReturnType<typeof submission>>;
const prefix = (user: string) => "hangultype.pending.v2." + user + ".";
const lifetime = 7 * 24 * 60 * 60 * 1000;

function forget(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* Restricted browser storage. */
  }
}

export function permanent(error: unknown) {
  return (
    error instanceof ApiError && [400, 403, 409, 422].includes(error.status)
  );
}

export async function deliver(user: string, body: Submission) {
  const key = prefix(user) + body.client_submission_id;
  try {
    localStorage.setItem(key, JSON.stringify(body));
  } catch {
    /* Still try online. */
  }
  try {
    const receipt = await api.submitAttempt(user, body);
    forget(key);
    return receipt;
  } catch (error) {
    if (permanent(error)) forget(key);
    throw error;
  }
}

export async function retryPending(user: string) {
  let keys: string[];
  try {
    keys = Object.keys(localStorage).filter((k) =>
      k.startsWith("hangultype.pending.v2."),
    );
  } catch {
    return false;
  }
  const pending: Submission[] = [];
  for (const key of keys) {
    try {
      const body = JSON.parse(localStorage.getItem(key) ?? "null");
      if (
        !body?.client_submission_id ||
        !Number.isFinite(body.end_time) ||
        Date.now() - body.end_time > lifetime
      ) {
        forget(key);
      } else if (key === prefix(user) + body.client_submission_id)
        pending.push(body);
    } catch {
      forget(key);
    }
  }
  const receipts = await Promise.allSettled(
    pending.slice(0, 5).map((body) => deliver(user, body)),
  );
  return receipts.some((r) => r.status === "fulfilled");
}
