"use client";

import { useMemo, useRef, useState, Suspense } from "react";
import Link from "next/link";
import KoreanKeyboard from "@/components/KoreanKeyboard";
import { CharacterDisplay } from "@/components/practice/CharacterDisplay";
import { LessonIntro } from "@/components/practice/LessonIntro";
import { CompletionModal } from "@/components/practice/CompletionModal";
import { PerformanceStats } from "@/components/practice/PerformanceStats";
import { GuidanceMessage } from "@/components/practice/GuidanceMessage";
import { KeyboardWarning } from "@/components/practice/KeyboardWarning";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { splitTextIntoLines } from "@/utils/typing/textSplitting";
import {
  describeLine,
  progressPercent,
  reviewCharacters,
} from "@/utils/typing/practice";
import { useKoreanTyping } from "@/hooks/useKoreanTyping";
import { usePerformanceTracking } from "@/hooks/usePerformanceTracking";
import { useLessonProgress } from "@/hooks/useLessonProgress";
import { useAuth } from "@/context/AuthContext";
import { Lesson } from "@/types/lesson";

interface SessionProps {
  lesson: Lesson;
  nextId?: string;
  userId?: string;
}

function LessonSession(props: SessionProps) {
  const [review, setReview] = useState("");
  const [attempt, setAttempt] = useState(0);
  return (
    <PracticeRun
      key={attempt}
      {...props}
      review={review}
      restart={(text) => {
        setReview(text);
        setAttempt((n) => n + 1);
      }}
    />
  );
}

function PracticeRun({
  lesson,
  nextId,
  userId,
  review,
  restart,
}: SessionProps & {
  review: string;
  restart: (text: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [intro, setIntro] = useState(!review);
  const lines = useMemo(
    () => splitTextIntoLines(review || lesson.targetText, 35).map(describeLine),
    [lesson.targetText, review],
  );
  const {
    index,
    run,
    guidance,
    activeKeys,
    shiftPressed,
    inputProps,
    finished,
    dismissWarning,
    finishLine,
  } = useKoreanTyping(lines);
  const stats = usePerformanceTracking(
    run,
    finished,
    lesson.id,
    review ? undefined : userId,
  );
  const current = lines[index];
  const offsets = useMemo(() => {
    const counts = [0];
    for (const line of lines)
      counts.push(counts[counts.length - 1] + line.strokes.length);
    return counts;
  }, [lines]);
  const total = offsets[lines.length];
  const previous = offsets[index];
  const progress = progressPercent(previous, run.line, total, finished);
  const commit = run.line.complete && run.composing;
  const missed = useMemo(
    () => (finished ? reviewCharacters(run.misses) : []),
    [finished, run.misses],
  );

  return (
    <main className="min-h-dvh flex flex-col text-slate-100">
      <header className="border-b border-white/10 bg-slate-950/40">
        <div className="flex flex-wrap items-center justify-between gap-3 max-w-6xl mx-auto px-4 py-3">
          <Link
            href="/lessons"
            className="text-sm text-slate-300 hover:text-cyan-400"
          >
            ← Exit lesson
          </Link>
          <h1 className="font-mono text-sm text-slate-300 max-sm:sr-only">
            {review ? "Character review" : lesson.title}
          </h1>
          <PerformanceStats
            wpm={stats.wpm}
            accuracy={stats.accuracy}
            progress={progress}
          />
        </div>
      </header>

      <div className="flex-1 flex flex-col max-w-5xl mx-auto w-full p-4 gap-5 sm:gap-8">
        {intro ? (
          <LessonIntro
            lesson={lesson}
            currentLineIndex={index}
            totalLines={lines.length}
            onStart={() => setIntro(false)}
            isVisible
          />
        ) : finished ? (
          <CompletionModal
            {...stats}
            status={
              review
                ? "Practice only · Your lesson stats are unchanged."
                : stats.status
            }
            onTryAgain={() => restart("")}
            nextId={nextId}
            review={missed}
            reviewing={!!review}
            onReview={() => restart([...missed, ...missed].join(" "))}
          />
        ) : (
          <>
            <div className="flex justify-between gap-2 items-center sm:mt-6">
              <GuidanceMessage
                message={
                  commit
                    ? "Press Enter to commit the last character."
                    : run.end
                      ? "Line complete"
                      : guidance.message
                }
              />
              <span className="font-mono text-xs whitespace-nowrap text-slate-300">
                {review ? "REVIEW" : "LINE"} {index + 1}/{lines.length}
              </span>
            </div>
            <div>
              {run.warning && (
                <KeyboardWarning
                  onClose={() => {
                    dismissWarning();
                    inputRef.current?.focus();
                  }}
                />
              )}
              <span className="sr-only" id="target" lang="ko">
                {current.chars.join("")}
              </span>
              <label className="block cursor-text p-3 rounded-xl border border-slate-700 focus-within:border-cyan-400/70 bg-slate-950/40">
                <span className="sr-only">Type line {index + 1} in Korean</span>
                <CharacterDisplay chars={current.chars} line={run.line} />
                <input
                  key={index}
                  ref={inputRef}
                  lang="ko"
                  aria-describedby="target"
                  type="text"
                  maxLength={current.chars.length * 4 + 16}
                  className="sr-only"
                  {...inputProps}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  autoFocus
                />
              </label>
              {commit && (
                <button
                  className="mt-3 rounded-lg bg-cyan-400 p-3 text-slate-950 font-bold"
                  onClick={() => {
                    if (inputRef.current) finishLine(inputRef.current);
                  }}
                >
                  Finish line
                </button>
              )}
              {index > 0 && (
                <p className="text-sm text-emerald-300 mt-4 break-all">
                  Previous ·{" "}
                  <span lang="ko">{lines[index - 1].chars.join("")}</span>
                </p>
              )}
              {lines[index + 1] && (
                <p className="text-sm text-slate-400 mt-4 break-all">
                  Up next ·{" "}
                  <span lang="ko">{lines[index + 1].chars.join("")}</span>
                </p>
              )}
            </div>
            <div
              aria-hidden="true"
              onClick={() => inputRef.current?.focus()}
              className="hidden sm:block mt-auto mx-auto w-full max-w-3xl pb-6"
            >
              <KoreanKeyboard
                activeKeys={activeKeys}
                guideKeys={guidance.keys}
                focusKeys={lesson.focusKeys}
                shiftActive={shiftPressed}
              />
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function PracticePageContent() {
  const { lesson, next, error } = useLessonProgress();
  const { user, loading } = useAuth();
  if (error) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-5">
        <h1 role="alert">{error}</h1>
        <button
          onClick={() => window.location.reload()}
          className="text-cyan-300"
        >
          Retry
        </button>
        <Link href="/lessons">Back to lessons</Link>
      </main>
    );
  }
  if (!lesson || loading)
    return (
      <p role="status" className="p-8">
        Loading lesson…
      </p>
    );
  return (
    <LessonSession
      key={JSON.stringify([lesson.id, user?.id])}
      lesson={lesson}
      nextId={next?.id}
      userId={user?.id}
    />
  );
}

export default function PracticePage() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<p role="status">Loading lesson…</p>}>
        <PracticePageContent />
      </Suspense>
    </ErrorBoundary>
  );
}
