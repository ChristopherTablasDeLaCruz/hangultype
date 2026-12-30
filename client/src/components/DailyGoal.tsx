import { useState, useEffect } from "react";

const choices = [1, 2, 3, 5];
export function goalMessage(count: number, target: number) {
  if (!target) return "Choose a goal if it helps you practice.";
  if (count >= target) return "Goal reached! Take a break whenever you like.";
  return (
    (target - count === 1
      ? "One more lesson"
      : target - count + " more lessons") + " to reach your goal."
  );
}
export function DailyGoal({
  storageKey,
  day,
  lessons,
}: {
  storageKey: string;
  day: string;
  lessons: number;
}) {
  const [target, setTarget] = useState(0);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    try {
      const n = Number(localStorage.getItem(storageKey));
      setTarget(choices.includes(n) ? n : 0);
    } catch {
      setBlocked(true);
    }
  }, [storageKey]);
  function change(n: number) {
    try {
      if (n) localStorage.setItem(storageKey, String(n));
      else localStorage.removeItem(storageKey);
      setTarget(n);
      setBlocked(false);
    } catch {
      setBlocked(true);
    }
  }
  return (
    <section className="daily-goal">
      <label>
        Daily goal{" "}
        <select value={target} onChange={(e) => change(Number(e.target.value))}>
          <option value={0}>Off</option>
          {choices.map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "lesson" : "lessons"}
            </option>
          ))}
        </select>
      </label>
      {target > 0 && (
        <>
          <progress
            max={target}
            value={Math.min(target, lessons)}
            aria-label="Daily goal progress"
          />
          <p>
            {lessons} distinct lessons · {day} UTC
          </p>
        </>
      )}
      <p role="status">
        {blocked
          ? "Couldn’t save a goal on this browser."
          : goalMessage(lessons, target)}
      </p>
      <p className="note">
        This browser only. Each saved lesson counts once per UTC day. Missing a
        day costs nothing.
      </p>
    </section>
  );
}
