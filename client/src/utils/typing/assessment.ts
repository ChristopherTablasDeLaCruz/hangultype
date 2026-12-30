import { calculateTimedWPM } from "./accuracy";
import type { Run } from "./practice";

export function assessmentResult(run: Run, required: number, help: boolean) {
  const ms = run.end - run.start;
  const reason = run.pasted
    ? "Pasted or dropped text"
    : help
      ? "Keyboard help used"
      : ms < 10000
        ? "Under 10 seconds"
        : run.errors * 10 > run.total
          ? "Below 90% accuracy"
          : run.total - run.errors < required ||
              calculateTimedWPM(run.total, ms) >= 250
            ? "Stroke count or speed outside the scoring range"
            : null;
  return { reason, wpm: calculateTimedWPM(required, ms) };
}
