import { useEffect, useRef, useState } from "react";
import {
  calculateTimedWPM,
  calculateKeystrokeAccuracy,
} from "@/utils/typing/accuracy";
import { Run } from "@/utils/typing/practice";
import { api } from "@/lib/api";

export function usePerformanceTracking(
  run: Run,
  finished: boolean,
  lessonId: string,
  userId?: string,
) {
  const [status, setStatus] = useState("Saving progress…");
  const submitted = useRef(false);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!run.start || finished) return;
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [run.start, finished]);

  const elapsed = (finished ? run.end : Date.now()) - run.start;
  const wpm =
    run.start && (elapsed >= 1000 || finished)
      ? calculateTimedWPM(run.total, elapsed)
      : 0;
  const accuracy = calculateKeystrokeAccuracy(run.total, run.errors);

  useEffect(() => {
    if (!finished || !userId || submitted.current) return;
    submitted.current = true;
    if (run.pasted || run.end - run.start < 10) {
      setStatus(
        "Practice only. Type the lesson without pasting to save a score.",
      );
      return;
    }
    api
      .submitAttempt(userId, {
        lesson_id: lessonId,
        start_time: run.start,
        end_time: run.end,
        total_keystrokes: run.total,
        error_count: run.errors,
      })
      .then(
        ({ data }) =>
          setStatus(
            data.verified
              ? "Progress saved."
              : "Speed exceeded the verification limit. This run won’t count toward progress.",
          ),
        () =>
          setStatus(
            "Couldn’t confirm the save. Check My Stats before retrying.",
          ),
      );
  }, [finished, run, lessonId, userId]);

  return {
    wpm,
    accuracy,
    status: userId ? status : "Guest session · Progress isn’t saved.",
  };
}
