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

export function GuidanceMessage(props: GuidanceProps) {
  const finger =
    props.fingers &&
    !props.hiddenCue &&
    !props.guidance.keys.includes("backspace") &&
    props.stroke &&
    !props.invalid &&
    !props.done &&
    !props.commit &&
    fingerCue(props.stroke);
  return (
    <p
      role="status"
      aria-atomic="true"
      id="hint"
      className={props.fingers ? "hint with-hands" : "hint"}
    >
      <span>
        {cue(props)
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
