"use client";
import { AccountPanel } from "@/components/AccountPanel";
import { Loading } from "@/components/Loading";

import { api } from "@/lib/api";
import { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Garden, GardenHeader } from "@/components/Garden";
import {
  KoreanStory,
  useKoreanStory,
} from "@/components/practice/StoryLanguage";
import { messages } from "@/app/write/messages";
import { stories } from "@/utils/typing/stories";
import { getWarmup } from "@/utils/typing/warmups";
import Link from "next/link";
import {
  effectiveHints,
  GuidanceStatus,
  HintMode,
  HintSettings,
} from "@/components/practice/Hints";
import KoreanKeyboard from "@/components/KoreanKeyboard";
import { CharacterDisplay } from "@/components/practice/CharacterDisplay";
import { LessonIntro } from "@/components/practice/LessonIntro";
import { Placement } from "@/components/practice/Placement";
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
  next?: Lesson;
  warmup?: boolean;
  story?: boolean;
  userId?: string;
}

function LessonSession(props: SessionProps) {
  const [mode, setMode] = useState<HintMode>(() => {
    if (props.lesson.activity === "assessment") return "off";
    if (props.lesson.activity === "adaptive") return "request";
    if (typeof window !== "undefined") {
      try {
        const saved = sessionStorage.getItem("hangultype.hints");
        if (
          saved === "fade" ||
          saved === "off" ||
          saved === "keys" ||
          saved === "request"
        )
          return saved;
      } catch {
        /* Storage is optional. */
      }
    }
    return "full";
  });
  function change(next: HintMode) {
    setMode(next);
    if (props.lesson.activity) return;
    try {
      sessionStorage.setItem("hangultype.hints", next);
    } catch {
      /* Use in-memory setting. */
    }
  }
  const [review, setReview] = useState("");
  const [attempt, setAttempt] = useState(0);
  return (
    <PracticeRun
      key={attempt}
      mode={mode}
      change={change}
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
  next,
  warmup = false,
  story = false,
  userId,
  review,
  restart,
  mode: preference,
  change,
}: SessionProps & {
  review: string;
  mode: HintMode;
  change: (mode: HintMode) => void;
  restart: (text: string) => void;
}) {
  const ko = useKoreanStory();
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
  const [revealed, setRevealed] = useState<typeof run.line | null>(null);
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
  const mode = effectiveHints(preference, progress, 100);
  const guided =
    mode === "full" ||
    mode === "keys" ||
    (mode === "request" && revealed === run.line);
  // The guided introduction itself exposes the first key.
  const [hintsUsed, setHintsUsed] = useState(guided);
  function changeHints(next: HintMode) {
    if (next === "fade" || next === "keys" || next === "full")
      setHintsUsed(true);
    setRevealed(null);
    change(next);
  }
  const stats = usePerformanceTracking(
    run,
    finished,
    lesson,
    mode,
    hintsUsed || guided,
    review || warmup || story ? undefined : userId,
    !review && !warmup && !story && !userId,
  );
  const commit = run.line.complete && run.composing;
  const missed = useMemo(
    () => (finished ? reviewCharacters(run.misses) : []),
    [finished, run.misses],
  );

  const timed = lesson.activity === "assessment";
  const typing = !intro && !finished;
  return (
    <div className="garden-page">
      <GardenHeader
        onHelpDismiss={() => {
          if (!finished) setHintsUsed(true);
          inputRef.current?.focus();
        }}
      />
      <main
        lang={ko ? "ko" : "en"}
        id="main"
        tabIndex={-1}
        className={typing ? "practice" : "activity"}
      >
        {!typing && <Garden celebrate={finished} />}
        {finished && (
          <h1 className="sr-only">
            {review ? (ko ? "글자 복습" : "Character review") : lesson.title}
          </h1>
        )}
        {intro ? (
          <LessonIntro
            lesson={lesson}
            story={story}
            warmup={warmup}
            mode={preference}
            change={timed ? undefined : changeHints}
            firstStroke={current.strokes[0]}
            totalLines={lines.length}
            onStart={() => setIntro(false)}
          />
        ) : finished ? (
          <CompletionModal
            {...stats}
            placement={
              timed ? <Placement run={run} help={hintsUsed} /> : undefined
            }
            activity={lesson.activity}
            signedIn={!!userId}
            status={
              review
                ? "Practice only · Your lesson stats are unchanged."
                : story
                  ? "Story practice · No score saved."
                  : warmup
                    ? "Warm-ups don’t change your stats."
                    : stats.status
            }
            onTryAgain={() => restart("")}
            story={story}
            warmup={warmup}
            lines={lines.length}
            nextId={next?.id}
            nextTitle={next?.title}
            review={lesson.activity ? [] : missed}
            reviewing={!!review}
            onReview={() => restart([...missed, ...missed].join(" "))}
          />
        ) : (
          <>
            <h1 className="botanical-title">
              {review ? (ko ? "글자 복습" : "Character review") : lesson.title}
            </h1>
            <div className="line-info">
              <strong>
                {ko
                  ? index + 1 + " / " + lines.length + "줄"
                  : (review ? "Review" : "Line") +
                    " " +
                    (index + 1) +
                    " of " +
                    lines.length}
              </strong>
              {timed ? (
                <strong role="timer">
                  {(stats.elapsed / 1000).toFixed(1)} s · {stats.accuracy}%
                </strong>
              ) : (
                <PerformanceStats
                  wpm={stats.wpm}
                  accuracy={stats.accuracy}
                  progress={progress}
                />
              )}
            </div>
            <div>
              {run.warning ? (
                <KeyboardWarning
                  expected={current.chars[run.line.exact]}
                  onClose={() => {
                    dismissWarning();
                    inputRef.current?.focus();
                  }}
                />
              ) : (
                <GuidanceMessage
                  guidance={guidance}
                  hiddenCue={!guided}
                  fingers={mode === "full"}
                  commit={commit}
                  done={!!run.end}
                  invalid={run.line.invalid}
                  stroke={current.strokes[run.line.matched]}
                />
              )}
              <span className="sr-only" id="target" lang="ko">
                {current.chars.join("")}
              </span>
              <label className="typing-box">
                <span className="sr-only">
                  {ko
                    ? index + 1 + "번째 줄을 한글로 입력하세요"
                    : "Type line " + (index + 1) + " in Korean"}
                </span>
                <CharacterDisplay chars={current.chars} line={run.line} />
                <input
                  key={index}
                  ref={inputRef}
                  lang="ko"
                  aria-describedby="target hint"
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
                  className="btn mt-4"
                  onClick={() => {
                    if (inputRef.current) finishLine(inputRef.current);
                  }}
                >
                  {ko ? "줄 마치기" : "Finish line"}
                </button>
              )}
            </div>
            {guided && (
              <div
                aria-hidden="true"
                onClick={() => inputRef.current?.focus()}
                className="hidden sm:block mt-4 mx-auto w-full max-w-3xl"
              >
                <KoreanKeyboard
                  activeKeys={activeKeys}
                  guideKeys={guidance.keys}
                  focusKeys={lesson.focusKeys}
                  showHands={mode === "full"}
                  numberRow={/[0-9!@#$%^&*()_-]/.test(lesson.targetText)}
                  stroke={current.strokes[run.line.matched]}
                  shiftActive={shiftPressed}
                />
              </div>
            )}
            <div className="hint-controls">
              {!timed && (
                <HintSettings mode={preference} change={changeHints} />
              )}
              {mode === "request" && (
                <button
                  className="plain-button"
                  // Keep the IME composing while the learner requests a hint.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setHintsUsed(true);
                    setRevealed(run.line);
                    inputRef.current?.focus();
                  }}
                >
                  {ko ? "다음 키 보기" : "Show next key"}
                </button>
              )}
              <button
                className="plain-button"
                onClick={() => inputRef.current?.focus()}
              >
                {ko ? "계속 입력하기" : "Resume typing"}
              </button>
            </div>
            {timed && hintsUsed && (
              <p className="note">Practice only · Keyboard help was opened.</p>
            )}
            {!timed && !review && !warmup && !story && (
              <GuidanceStatus mode={mode} used={hintsUsed || guided} />
            )}
            {index > 0 && (
              <p className="note mt-4 break-all">
                {ko ? "이전 줄 ·" : "Previous ·"}{" "}
                <span lang="ko">{lines[index - 1].chars.join("")}</span>
              </p>
            )}
            {lines[index + 1] && (
              <p className="note mt-4 break-all">
                {ko ? "다음 줄 ·" : "Up next ·"}{" "}
                <span lang="ko">{lines[index + 1].chars.join("")}</span>
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Activity({ id }: { id: string }) {
  const [lesson, setLesson] = useState<Lesson | null>();
  const { user, loading } = useAuth();
  useEffect(() => {
    let active = true;
    api.activity(id).then(
      (row) => {
        if (active) setLesson(row);
      },
      () => {
        if (active) setLesson(null);
      },
    );
    return () => {
      active = false;
    };
  }, [id]);
  if (lesson === null)
    return (
      <AccountPanel>
        <h1 role="alert">Activity unavailable</h1>
        <button className="btn light" onClick={() => window.location.reload()}>
          Retry
        </button>
        <Link className="btn" href="/lessons">
          Pick a lesson
        </Link>
      </AccountPanel>
    );
  if (loading || !lesson)
    return (
      <AccountPanel>
        <Loading label="Loading activity…" />
      </AccountPanel>
    );
  return (
    <LessonSession
      key={user?.id ?? "guest"}
      lesson={lesson}
      userId={user?.id}
    />
  );
}

function PracticePageContent() {
  const id = useSearchParams().get("warmup");
  const task = useSearchParams().get("activity");
  const storyId = useSearchParams().get("story");
  const ko = useSearchParams().get("lang") === "ko";
  if (storyId !== null) {
    const story = stories.find((item) => item.id === storyId);
    return story ? (
      <KoreanStory.Provider value={ko}>
        <LessonSession
          key={story.id}
          lesson={
            ko
              ? {
                  ...story,
                  title: messages.ko.titles[story.id],
                  instructions:
                    "띄어쓰기와 문장 부호에 맞춰 한 줄씩 입력하세요.",
                }
              : story
          }
          story
        />
      </KoreanStory.Provider>
    ) : (
      <AccountPanel>
        <h1>Story unavailable</h1>
        <Link href="/write" className="btn">
          Choose a story
        </Link>
      </AccountPanel>
    );
  }
  if (task) return <Activity id={task} key={task} />;
  if (id === null) return <Curriculum />;
  const activity = getWarmup(id);
  if (activity) return <LessonSession key={id} {...activity} warmup />;
  return (
    <AccountPanel>
      <h1>Warm-up not found</h1>
      <Link href="/lessons" className="btn">
        Pick another activity
      </Link>
    </AccountPanel>
  );
}

function Curriculum() {
  const { lesson, next, error } = useLessonProgress();
  const { user, loading } = useAuth();
  if (error) {
    return (
      <AccountPanel>
        <h1 role="alert">{error}</h1>
        <button onClick={() => window.location.reload()} className="btn">
          Retry
        </button>
        <Link className="plain-button" href="/lessons">
          Back to lessons
        </Link>
      </AccountPanel>
    );
  }
  if (!lesson || loading)
    return (
      <AccountPanel>
        <Loading label="Loading lesson…" />
      </AccountPanel>
    );
  return (
    <LessonSession
      key={JSON.stringify([lesson.id, user?.id])}
      lesson={lesson}
      next={next}
      userId={user?.id}
    />
  );
}

export default function PracticePage() {
  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <AccountPanel>
            <Loading label="Loading lesson…" />
          </AccountPanel>
        }
      >
        <PracticePageContent />
      </Suspense>
    </ErrorBoundary>
  );
}
