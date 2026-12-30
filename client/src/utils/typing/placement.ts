import type { Lesson } from "@/types/lesson";
import type { Run } from "./practice";
import { practiceFor } from "@/lib/dashboard";
import { calculateTimedWPM } from "./accuracy";
import { keyName } from "@/utils/korean/keys";

export function placement(run: Run, help: boolean, lessons: Lesson[]) {
  const duration = run.end - run.start;
  if (
    help ||
    run.pasted ||
    duration < 10000 ||
    calculateTimedWPM(run.total, duration) >= 250
  )
    return;
  const samples = Object.entries(run.buckets);
  const observed = samples.reduce((n, [, b]) => n + b.correct + b.errors, 0);
  if (observed < 20 || observed * 2 < run.total) return;
  const weak = samples
    .filter(([, b]) => b.errors >= 2 && b.errors * 10 > b.correct + b.errors)
    .sort(([a, x], [b, y]) => y.errors - x.errors || (a < b ? -1 : 1));
  for (const [key] of weak) {
    const lesson = practiceFor(key, lessons);
    if (lesson)
      return {
        lesson,
        reason: "You missed " + keyName(key) + " more than once.",
      };
  }
  const phase =
    run.errors * 20 <= run.total
      ? "sentences"
      : run.errors * 10 <= run.total
        ? "words"
        : "syllables";
  const lesson = lessons.find((l) => l.phase === phase);
  if (lesson) return { lesson, reason: "Based on accuracy in this passage." };
}
