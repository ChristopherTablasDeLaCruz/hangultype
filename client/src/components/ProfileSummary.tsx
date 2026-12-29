import Link from "next/link";
import { Icon } from "./Icon";

export interface LessonStats {
  completedCount: number;
  totalLessonCount: number;
  avgWpm: number;
  avgAccuracy: number;
}

export function ProfileSummary({
  name,
  stats,
}: {
  name?: string;
  stats: LessonStats;
}) {
  const { completedCount, totalLessonCount, avgWpm, avgAccuracy } = stats;
  return (
    <>
      {name && (
        <p className="lesson-label profile-name">
          <Icon name="user" />
          <bdi>{name}</bdi>
        </p>
      )}
      <h1 className="botanical-title">My stats</h1>
      <div className="profile-progress">
        <h2>Overall progress</h2>
        <p>
          <strong>{completedCount}</strong> of {totalLessonCount} lessons
          complete
          {totalLessonCount > 0 && (
            <> · {Math.round((100 * completedCount) / totalLessonCount)}%</>
          )}
        </p>
        {totalLessonCount > 0 && (
          <progress
            aria-label="Lessons complete"
            max={totalLessonCount}
            value={completedCount}
          />
        )}
        <p>
          {!totalLessonCount
            ? "Try a warm-up while you wait for lessons."
            : completedCount === 0
              ? "Pick a lesson to start your garden."
              : completedCount === totalLessonCount
                ? "You finished every lesson! Pick a favorite to practice again."
                : "Look how much you’ve practiced! Keep growing at your own pace."}
        </p>
      </div>
      <section className="profile-averages">
        <h2>My lesson averages</h2>
        <p className="note">
          Across saved, verified attempts, including retries.
        </p>
        <dl>
          <div>
            <dt>Accuracy</dt>
            <dd>{avgAccuracy}%</dd>
          </div>
          <div>
            <dt>Words per minute</dt>
            <dd>{avgWpm}</dd>
          </div>
        </dl>
      </section>
      <Link className="btn" href="/lessons">
        Pick a lesson <Icon name="arrow" />
      </Link>
    </>
  );
}
