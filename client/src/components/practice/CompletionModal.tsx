import { LessonConfetti } from "./LessonConfetti";
import Link from "next/link";
import { Icon } from "../Icon";

interface CompletionProps {
  activity?: "assessment" | "adaptive";
  placement?: React.ReactNode;
  elapsed?: number;
  signedIn?: boolean;
  wpm: number;
  accuracy: number;
  status: string;
  onRetrySave?: () => void;
  onTryAgain: () => void;
  nextId?: string;
  nextTitle?: string;
  review: string[];
  onReview: () => void;
  reviewing: boolean;
  story?: boolean;
  warmup?: boolean;
  lines?: number;
}

// The Enter that commits an IME composition can reach the next focused
// element. Focus a heading on mount, and keep the ref stable across saves.
function focusResult(heading: HTMLHeadingElement | null) {
  heading?.focus();
}

export function CompletionModal({
  wpm,
  accuracy,
  status,
  onRetrySave,
  activity,
  placement,
  elapsed = 0,
  signedIn,
  onTryAgain,
  nextId,
  nextTitle,
  review,
  onReview,
  reviewing,
  story,
  warmup = false,
  lines = 1,
}: CompletionProps) {
  const canReview = !reviewing && review.length > 0;
  return (
    <>
      {!reviewing && !warmup && <LessonConfetti />}
      <section aria-labelledby="result" className="paper result">
        <p className="lesson-label">
          100% done ·{" "}
          {lines === 1 ? "One whole line!" : "All " + lines + " lines!"}
        </p>
        <h2
          className="botanical-title"
          id="result"
          ref={focusResult}
          tabIndex={-1}
        >
          {activity === "assessment"
            ? "Assessment complete"
            : activity
              ? "Targeted review complete"
              : reviewing
                ? "Review complete"
                : warmup
                  ? "Warm-up complete"
                  : story
                    ? "Story complete"
                    : "Lesson complete"}
        </h2>
        {activity === "assessment" && (
          <>
            <h3>
              {wpm} corrected WPM · {accuracy}% accuracy
            </h3>
            <p>{(elapsed / 1000).toFixed(1)} seconds · Fixed v1</p>
            <p className="note">
              Each five required strokes count as one word. Retyping adds time
              without adding words.
            </p>
          </>
        )}
        <p role="status" className="note">
          {status}
        </p>
        {onRetrySave && (
          <button className="btn light" onClick={onRetrySave}>
            Retry save
          </button>
        )}
        {placement}
        {canReview && (
          <div className="review">
            <h3>
              {review.length === 1 ? "Try this one twice?" : "Try these twice?"}
            </h3>
            <div className="letter-tiles" lang="ko">
              {review.map((char) => (
                <span className="sample" key={char}>
                  {char}
                </span>
              ))}
            </div>
            <button onClick={onReview} className="btn">
              Start review <Icon name="arrow" />
            </button>
            <p className="note">This won’t change your lesson stats.</p>
          </div>
        )}
        <div className="actions">
          {story && (
            <Link href="/write" className="btn">
              More stories
            </Link>
          )}
          {activity && signedIn && (
            <Link
              className="btn"
              href={activity === "adaptive" ? "/profile#daily" : "/profile"}
            >
              {activity === "adaptive" ? "My review plan" : "My progress"}
            </Link>
          )}
          {activity === "assessment" && (
            <Link className="btn light" href="/assessments">
              More passages
            </Link>
          )}
          {nextId ? (
            <Link
              className={canReview ? "btn light" : "btn"}
              href={{
                pathname: "/practice",
                query: warmup ? { warmup: nextId } : { lesson: nextId },
              }}
            >
              <span>
                {warmup ? "Next warm-up" : "Next lesson"}
                {nextTitle && " · " + nextTitle}
              </span>
              <Icon name="arrow" />
            </Link>
          ) : (
            warmup && (
              <Link className="btn" href="/practice">
                Start a lesson →
              </Link>
            )
          )}
          <button onClick={onTryAgain} className="plain-button">
            {activity
              ? "Retry activity"
              : warmup
                ? "Retry warm-up"
                : story
                  ? "Retry story"
                  : "Retry lesson"}
          </button>
          <Link href="/lessons" className="plain-button">
            All lessons
          </Link>
        </div>
        {activity !== "assessment" && (
          <details>
            <summary>{accuracy}% accuracy</summary>
            <p>{wpm} words per minute</p>
          </details>
        )}
      </section>
    </>
  );
}
