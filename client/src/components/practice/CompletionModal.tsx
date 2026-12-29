import Link from "next/link";

interface CompletionProps {
  wpm: number;
  accuracy: number;
  status: string;
  onTryAgain: () => void;
  nextId?: string;
  review: string[];
  onReview: () => void;
  reviewing: boolean;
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
  onTryAgain,
  nextId,
  review,
  onReview,
  reviewing,
}: CompletionProps) {
  return (
    <section
      aria-labelledby="result"
      className="my-auto mx-auto w-full max-w-xl rounded-2xl p-6 sm:p-9 bg-slate-900 border border-emerald-500/30"
    >
      <h2
        id="result"
        ref={focusResult}
        tabIndex={-1}
        className="text-2xl font-bold text-emerald-300"
      >
        {reviewing ? "Review complete" : "Lesson complete"}
      </h2>
      <p className="mt-3 font-mono text-slate-100">
        {wpm} WPM · {accuracy}% accuracy
      </p>
      <p role="status" className="mt-2 text-sm text-slate-300">
        {status}
      </p>
      {!reviewing && review.length > 0 && (
        <div className="my-6 rounded-xl bg-slate-950/70 p-5">
          <h3 className="text-sm font-bold text-slate-200">
            Characters to review
          </h3>
          <p lang="ko" className="my-3 text-2xl text-yellow-300">
            {review.join(" ")}
          </p>
          <p className="mb-3 text-sm text-slate-300">
            Practice your most missed characters twice. This drill won’t affect
            your stats.
          </p>
          <button onClick={onReview} className="font-bold text-cyan-300 py-2">
            Start review →
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-3 mt-6 text-sm font-bold">
        <button
          onClick={onTryAgain}
          className="rounded-lg bg-slate-800 p-3"
        >
          Retry lesson
        </button>
        {nextId && (
          <Link
            href={{ pathname: "/practice", query: { lesson: nextId } }}
            className="rounded-lg bg-cyan-400 text-slate-950 p-3"
          >
            Next lesson →
          </Link>
        )}
        <Link href="/lessons" className="p-3 text-slate-300">
          All lessons
        </Link>
      </div>
    </section>
  );
}
