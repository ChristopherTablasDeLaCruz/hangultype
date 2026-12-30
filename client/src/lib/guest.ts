import type { Lesson } from "@/types/lesson";
import type { Run } from "@/utils/typing/practice";
import {
  calculateKeystrokeAccuracy,
  calculateTimedWPM,
} from "@/utils/typing/accuracy";

// Preview and published lessons may reuse IDs for different targets.
const key =
  "hangultype.guest.v1." +
  (process.env.NEXT_PUBLIC_GUEST_PREVIEW === "true" ? "preview" : "live");
export type Summary = {
  id: string;
  accuracy: number;
  wpm: number;
  day: string;
};
export function guestHistory(): Summary[] | null {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  const rows = JSON.parse(raw);
  if (
    !Array.isArray(rows) ||
    rows.length > 500 ||
    !rows.every(
      (r) =>
        r &&
        typeof r.id === "string" &&
        r.id.length <= 256 &&
        Number.isInteger(r.accuracy) &&
        r.accuracy >= 0 &&
        r.accuracy <= 100 &&
        Number.isInteger(r.wpm) &&
        r.wpm >= 0 &&
        r.wpm < 250 &&
        typeof r.day === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.day),
    )
  )
    throw Error("Invalid guest history");
  return rows;
}
export function enableHistory() {
  if (localStorage.getItem(key) === null) localStorage.setItem(key, "[]");
}
export const guestGoalKey = key + ".goal";
export function clearHistory() {
  localStorage.removeItem(guestGoalKey);
  localStorage.removeItem(key);
}
export function saveGuest(lesson: Lesson, run: Run) {
  try {
    const rows = guestHistory();
    if (!rows || lesson.activity)
      return "Guest session · Progress isn’t saved.";
    const elapsed = run.end - run.start;
    const wpm = calculateTimedWPM(run.total, elapsed);
    if (run.pasted || !run.start || !run.total || elapsed < 10 || wpm >= 250)
      return "Practice only · This score wasn’t saved.";
    const entry = {
      id: lesson.id,
      accuracy: calculateKeystrokeAccuracy(run.total, run.errors),
      wpm,
      day: new Date(run.end).toISOString().slice(0, 10),
    };
    localStorage.setItem(
      key,
      JSON.stringify(
        [entry, ...rows.filter((r) => r.id !== lesson.id)].slice(0, 500),
      ),
    );
    return "Lesson saved on this browser.";
  } catch {
    return "Couldn’t save on this browser. Check guest progress in Lessons.";
  }
}
