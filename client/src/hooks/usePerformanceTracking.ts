import { saveGuest } from "@/lib/guest";
import { useEffect, useRef, useState } from "react";
import {
  calculateTimedWPM,
  calculateKeystrokeAccuracy,
} from "@/utils/typing/accuracy";
import { assessmentResult } from "@/utils/typing/assessment";
import { describeLine, Run } from "@/utils/typing/practice";
import type { HintMode } from "@/components/practice/Hints";
import type { Lesson } from "@/types/lesson";
import {
  counts,
  deliver,
  permanent,
  reliableSaves,
  submission,
  Submission,
} from "@/lib/submissions";
import { api } from "@/lib/api";

export function usePerformanceTracking(
  run: Run,
  finished: boolean,
  lesson: Lesson,
  mode: HintMode,
  hintsUsed: boolean,
  userId?: string,
  guestLesson = false,
) {
  const [status, setStatus] = useState("Saving progress…");
  const local = guestLesson && !userId && !lesson.activity;
  const [pending, setPending] = useState<Submission>();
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

  const result =
    finished && lesson.activity === "assessment"
      ? assessmentResult(
          run,
          describeLine(lesson.targetText).strokes.length,
          hintsUsed,
        )
      : null;
  const reason = result?.reason;
  // Keep sending after navigation, even if hashing finishes after unmount.
  async function send(owner: string, body: Submission) {
    setPending(undefined);
    setStatus("Saving progress…");
    try {
      const { data } = await deliver(owner, body);
      setStatus(resultMessage(data.verified));
    } catch (error) {
      if (permanent(error)) {
        setStatus(
          "This result couldn’t be accepted. Reload the lesson before trying again.",
        );
      } else {
        setStatus("Couldn’t confirm the save. Check your connection.");
        setPending(body);
      }
    }
  }

  useEffect(() => {
    if (local && finished && !submitted.current) {
      submitted.current = true;
      setStatus(saveGuest(lesson, run));
      return;
    }
    if (
      !finished ||
      !userId ||
      submitted.current ||
      reason ||
      (lesson.activity && !reliableSaves)
    )
      return;
    submitted.current = true;
    if (run.pasted || run.end - run.start < 10) {
      setStatus(
        "Practice only. Type the lesson without pasting to save a score.",
      );
      return;
    }
    if (reliableSaves) {
      submission(run, lesson, mode, hintsUsed).then(
        (body) => send(userId, body),
        () =>
          setStatus(
            "Couldn’t prepare this save. Please use a secure connection.",
          ),
      );
    } else {
      api.submitAttempt(userId, counts(run, lesson)).then(
        ({ data }) => setStatus(resultMessage(data.verified)),
        () =>
          setStatus(
            "Couldn’t confirm the save. Check My Stats before retrying.",
          ),
      );
    }
  }, [finished, run, lesson, mode, hintsUsed, userId, reason, local]);

  return {
    onRetrySave: pending && userId ? () => send(userId, pending) : undefined,
    elapsed: run.start ? elapsed : 0,
    wpm: result?.wpm ?? wpm,
    accuracy,
    status: reason
      ? "Practice only · " + reason + "."
      : lesson.activity && !reliableSaves
        ? "Practice only · Activity saving is disabled."
        : userId || local
          ? status
          : "Guest session · Progress isn’t saved.",
  };
}

function resultMessage(verified: boolean) {
  return verified
    ? "Progress saved."
    : "Speed exceeded the verification limit. This run won’t count toward progress.";
}
