import { LessonConfetti } from "./LessonConfetti";
import Link from "next/link";
import { Icon } from "../Icon";

interface CompletionProps {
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
  onTryAgain,
  nextId,
  nextTitle,
  review,
  onReview,
  reviewing,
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
          {reviewing
            ? "Review complete"
            : warmup
              ? "Warm-up complete"
              : "Lesson complete"}
        </h2>
        <p role="status" className="note">
          {status}
        </p>
        {onRetrySave && (
          <button className="btn light" onClick={onRetrySave}>
            Retry save
          </button>
        )}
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
            {warmup ? "Retry warm-up" : "Retry lesson"}
          </button>
          <Link href="/lessons" className="plain-button">
            All lessons
          </Link>
        </div>
        <details>
          <summary>{accuracy}% accuracy</summary>
          <p>{wpm} words per minute</p>
        </details>
      </section>
    </>
  );
}
