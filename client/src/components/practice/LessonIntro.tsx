import { HintMode, HintSettings, HomeRow } from "./Hints";
import { Lesson } from "@/types/lesson";
import { keyName } from "@/utils/korean/keys";
import { Icon } from "../Icon";

interface LessonIntroProps {
  lesson: Lesson;
  totalLines: number;
  onStart: () => void;
  story?: boolean;
  warmup: boolean;
  firstStroke: string;
  mode?: HintMode;
  change?: (mode: HintMode) => void;
}

export function LessonIntro({
  lesson,
  totalLines,
  onStart,
  story,
  warmup,
  firstStroke,
  mode = "full",
  change,
}: LessonIntroProps) {
  const guided = mode === "fade" || mode === "full" || mode === "keys";
  const key = keyName(firstStroke);
  return (
    <section className="paper intro">
      <p className="lesson-label">
        {lesson.activity === "assessment"
          ? "Timed assessment"
          : lesson.activity
            ? "Targeted review"
            : warmup
              ? "Quick warm-up"
              : story
                ? "Story"
                : "Lesson " + lesson.id}{" "}
        · {totalLines} {totalLines === 1 ? "line" : "lines"}
      </p>
      <h1 className="botanical-title">{lesson.title}</h1>
      {lesson.activity === "assessment" && (
        <p>
          Hints are off. Start typing to begin timing. Your final confirmation
          stops the clock. Records require 90% accuracy and at least 10 seconds
          without help.
        </p>
      )}
      {lesson.activity === "adaptive" && (
        <p>
          Practice the key in the title. A due review needs two clear strokes
          and 90% on that key without help to advance. Use Show next key
          whenever you need help.
        </p>
      )}
      {guided && lesson.instructions && <p>{lesson.instructions}</p>}
      {guided &&
        lesson.focusKeys.length > 0 &&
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
        {guided && key && (
          <>
            First, press{" "}
            <span className="whitespace-nowrap">
              <kbd>{key}</kbd> for <span lang="ko">{firstStroke}</span>.
            </span>
          </>
        )}
      </p>
      {change && <HintSettings mode={mode} change={change} />}
      {mode === "fade" && (
        <p>
          Start with hands and keys. After one third, only keys appear. In the
          last third, ask for hints as needed.
        </p>
      )}
      {(mode === "full" || mode === "fade") && <HomeRow />}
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
