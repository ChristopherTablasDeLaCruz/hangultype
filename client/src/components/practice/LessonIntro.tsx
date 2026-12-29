import { Lesson } from "@/types/lesson";
import { keyName } from "@/utils/korean/keys";
import { Icon } from "../Icon";

interface LessonIntroProps {
  lesson: Lesson;
  totalLines: number;
  onStart: () => void;
  warmup: boolean;
  firstStroke: string;
}

export function LessonIntro({
  lesson,
  totalLines,
  onStart,
  warmup,
  firstStroke,
}: LessonIntroProps) {
  const key = keyName(firstStroke);
  return (
    <section className="paper intro">
      <p className="lesson-label">
        {warmup ? "Quick warm-up" : "Lesson " + lesson.id} · {totalLines}{" "}
        {totalLines === 1 ? "line" : "lines"}
      </p>
      <h1 className="botanical-title">{lesson.title}</h1>
      {lesson.instructions && <p>{lesson.instructions}</p>}
      {lesson.focusKeys.length > 0 &&
        (warmup || lesson.phase === "foundation") && (
          <div className="letter-tiles">
            {lesson.focusKeys.map((letter, index) => (
              <span className="sample" key={index}>
                <span lang="ko">{letter}</span>
                {keyName(letter) && <kbd>{keyName(letter)}</kbd>}
              </span>
            ))}
          </div>
        )}
      <p className="setup-cue">
        Switch to <b>Korean 2-Set</b> before you start.{" "}
        {key && (
          <>
            First, press{" "}
            <span className="whitespace-nowrap">
              <kbd>{key}</kbd> for <span lang="ko">{firstStroke}</span>.
            </span>
          </>
        )}
      </p>
      <button className="btn start" autoFocus onClick={onStart}>
        Let’s type <Icon name="arrow" />
      </button>
      <p className="note">
        {warmup
          ? "Warm-ups don’t change your stats."
          : "Take your time. You can fix letters with Backspace."}
      </p>
    </section>
  );
}
