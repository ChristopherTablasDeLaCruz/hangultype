import { useKoreanStory } from "./StoryLanguage";
import { fingerCue, keyName } from "@/utils/korean/keys";
import { SmartGuidance } from "@/utils/korean/guidance";

interface GuidanceProps {
  guidance: SmartGuidance;
  stroke?: string;
  invalid: boolean;
  commit: boolean;
  done: boolean;
  fingers?: boolean;
  hiddenCue?: boolean;
}

export function cue(props: GuidanceProps) {
  const message = instruction(props);
  if (props.guidance.releaseShift && !props.hiddenCue && message)
    return "Release Shift. " + message;
  return message;
}

function instruction({
  guidance,
  stroke,
  invalid,
  commit,
  done,
  hiddenCue,
}: GuidanceProps) {
  if (commit) return "Press Enter or choose Finish line to finish typing.";
  if (done) return "You finished this line!";
  if (invalid) {
    return hiddenCue || !guidance.message
      ? "Press Backspace to fix the mistake."
      : guidance.message;
  }
  if (hiddenCue) return "Type the highlighted text.";
  if (guidance.joinsBlocks || guidance.keys.includes("backspace"))
    return guidance.message;
  if (stroke === " ") return "Press Space for the gap.";
  const key = stroke && keyName(stroke);
  if (!key) return guidance.message;
  if (key === stroke)
    return /^\d$/.test(key)
      ? `Press ${key} on the number row.`
      : `Press the ${key} key.`;
  if (
    guidance.keys.includes("shift") ||
    !guidance.message ||
    guidance.message === "Type " + stroke
  )
    return "Press " + key + " for " + stroke + ".";
  return guidance.message + " (" + key + " next).";
}

export function koreanCue({
  guidance,
  commit,
  done,
  invalid,
  hiddenCue,
  stroke,
}: GuidanceProps) {
  if (commit) return "Enter를 누르거나 줄 마치기를 선택하세요.";
  if (done) return "한 줄을 완성했어요!";
  if (invalid || guidance.keys.includes("backspace"))
    return (
      (!hiddenCue && guidance.koreanMessage) ||
      "Backspace로 틀린 부분을 지우세요."
    );
  if (hiddenCue || !stroke) return "강조된 부분을 입력하세요.";
  if (guidance.koreanMessage) return guidance.koreanMessage;
  const key = keyName(stroke);
  const release = guidance.releaseShift ? "Shift를 놓고 " : "";
  return (
    release +
    (stroke === " "
      ? "스페이스바를 누르세요."
      : key === stroke
        ? key + " 키를 누르세요."
        : key + " 키로 " + stroke + " 입력")
  );
}

export function GuidanceMessage(props: GuidanceProps) {
  const ko = useKoreanStory();
  const finger =
    props.fingers &&
    !props.hiddenCue &&
    !props.guidance.keys.includes("backspace") &&
    props.stroke &&
    !props.invalid &&
    !props.done &&
    !props.commit &&
    fingerCue(props.stroke, ko);
  return (
    <p
      role="status"
      aria-atomic="true"
      id="hint"
      className={props.fingers ? "hint with-hands" : "hint"}
    >
      <span>
        {(ko ? koreanCue(props) : cue(props))
          ?.split(/([ㄱ-ㅎㅏ-ㅣ가-힣]+)/u)
          .map((part, index) =>
            index % 2 ? (
              <span key={index} lang="ko">
                {part}
              </span>
            ) : (
              part
            ),
          )}
        {finger && <span className="finger-cue">{finger.instruction}</span>}
      </span>
    </p>
  );
}
