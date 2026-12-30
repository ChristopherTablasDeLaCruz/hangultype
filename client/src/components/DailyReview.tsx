import Link from "next/link";
import { keyName } from "@/utils/korean/keys";
import type { Dashboard } from "@/lib/dashboard";

export function DailyReview({
  plan,
  last,
}: {
  plan: Dashboard["review"];
  last?: Dashboard["lastReview"];
}) {
  if (!plan) return null;
  return (
    <section
      tabIndex={-1}
      id="daily"
      className="daily-review"
      aria-label="Daily review"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2>Daily review</h2>
        <b>{plan.due ? plan.due + " due" : "All caught up"}</b>
      </div>
      {last && (
        <div className="review-receipt">
          <h3>
            Last review · {keyName(last.key)} · {last.day}
          </h3>
          <p>
            {last.independent ? "Independent" : "Guided"} ·{" "}
            {last.total
              ? last.correct + " of " + last.total + " correct"
              : "No clear target strokes"}
            .
          </p>
          <p>
            {last.outcome === "advanced"
              ? "Interval advanced."
              : last.outcome === "retry"
                ? "Review again after one day."
                : "Schedule unchanged."}{" "}
            {last.due && "Due " + last.due + " UTC."}
          </p>
        </div>
      )}
      {!plan.items.length ? (
        <p>
          Complete a lesson to build your practice plan. A key needs at least
          five observations.{" "}
          <Link href="/lessons" className="underline">
            Choose a lesson
          </Link>
        </p>
      ) : (
        <>
          <p>
            {plan.due
              ? "Start with the first key. Older reviews come first."
              : "Your next reviews are scheduled. Practice early if you like."}
          </p>
          <ul>
            {plan.items.map((item) => (
              <li key={item.key}>
                <Link
                  href={{ pathname: "/practice", query: { activity: item.id } }}
                >
                  <span lang="ko" className="review-symbol">
                    {item.key === " " ? "␣" : item.key}
                  </span>
                  <span className="grow">
                    <b>
                      {keyName(item.key)} · {item.accuracy}%
                    </b>
                    <small>
                      {item.observations} strokes
                      <br />
                      {item.ready ? "Due" : "Next"}{" "}
                      <time dateTime={item.due}>{item.due} UTC</time>
                    </small>
                  </span>
                  <span>
                    {item.ready ? "Review" : "Practice"}{" "}
                    <span aria-hidden="true">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <details>
            <summary>How spacing works</summary>
            <p>
              When a key is due, get at least 90% on that key without hints to
              move through 1, 3, 7, 14 and 30 days. We need at least two clear
              strokes. Help or a lower score brings the next review back to
              tomorrow. Early practice can’t advance the schedule.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
