import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { learningPath } from "@/utils/typing/path";

const phases = [
  ["foundation", "Letters", "Find vowels and consonants."],
  ["syllables", "Syllables", "Put letters together."],
  ["words", "Words", "Try a whole word."],
  ["sentences", "Sentences", "Practice spaces and punctuation."],
  ["advanced", "Stories", "Take longer passages one line at a time."],
];

export function Course({
  units,
  recommendation,
  done,
}: Omit<ReturnType<typeof learningPath>, "action">) {
  const [selected, select] = useState<string>();
  const active = selected ?? recommendation.phase;
  const group = units.filter((u) => u.phase === active);
  const [, title, hint] = phases.find(([id]) => id === active)!;
  return (
    <section aria-label="Course">
      <div role="group" aria-label="Choose a stage" className="phase-picker">
        {phases
          .filter(([id]) => units.some((u) => u.phase === id))
          .map(([id, label]) => (
            <button
              key={id}
              aria-pressed={active === id}
              aria-controls="stage"
              onClick={() => select(id)}
            >
              {label}
            </button>
          ))}
      </div>
      <div id="stage" data-phase={active}>
        <div className="phase-heading" aria-live="polite">
          <h2>{title}</h2>
          <p>{hint}</p>
        </div>
        {group.map(({ number, title: unitTitle, items, count }, index) => (
          <details
            className="unit"
            key={active + number}
            open={
              active === recommendation.phase
                ? items.includes(recommendation)
                : index === 0
            }
          >
            <summary>
              <span>
                Unit {number}
                {unitTitle && " · " + unitTitle}
              </span>
              <small>
                {count === undefined
                  ? items.length + " lessons"
                  : count + " / " + items.length + " complete"}
              </small>
              <Icon name="arrow" />
            </summary>
            {items.map((lesson) => (
              <Link
                key={lesson.id}
                className="lesson-card"
                href={{ pathname: "/practice", query: { lesson: lesson.id } }}
              >
                <span className="sample" lang="ko" aria-hidden="true">
                  {Array.from(lesson.targetText)[0]}
                </span>
                <div>
                  <p className="lesson-number">
                    Lesson {lesson.lessonNumber} · Level {lesson.difficulty} of
                    5{done.has(lesson.id) && " · ✓ Complete"}
                  </p>
                  <h3>{lesson.title}</h3>
                  {lesson.description && <p>{lesson.description}</p>}
                  {lesson.focusKeys.length > 0 && (
                    <p>
                      Focus ·{" "}
                      <span lang="ko">
                        {lesson.focusKeys
                          .map((k) => (k === " " ? "␣" : k))
                          .join(" ")}
                      </span>
                    </p>
                  )}
                </div>
                <Icon name="arrow" />
              </Link>
            ))}
          </details>
        ))}
      </div>
    </section>
  );
}
