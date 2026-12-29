import { keyName } from "@/utils/korean/keys";
import { SmartGuidance } from "@/utils/korean/guidance";

interface GuidanceProps {
  guidance: SmartGuidance;
  expected?: string;
  stroke?: string;
  invalid: boolean;
  commit: boolean;
  done: boolean;
}

export function cue({
  guidance,
  expected,
  stroke,
  invalid,
  commit,
  done,
}: GuidanceProps) {
  if (commit) return "Press Enter or choose Finish line to finish typing.";
  if (done) return "You finished this line!";
  if (invalid) {
    if (!expected) return "Press Backspace to remove the extra text.";
    return (
      "Press Backspace. Let’s try " +
      (expected === " " ? "a space" : expected) +
      " again."
    );
  }
  if (guidance.keys.includes("backspace")) return guidance.message;
  if (stroke === " ") return "Press Space for the gap.";
  const key = stroke && keyName(stroke);
  if (!key) return guidance.message;
  if (
    guidance.keys.includes("shift") ||
    !guidance.message ||
    guidance.message === "Type " + stroke
  )
    return "Press " + key + " for " + stroke + ".";
  return guidance.message + " (" + key + " next).";
}

export function GuidanceMessage(props: GuidanceProps) {
  return (
    <p role="status" aria-atomic="true" id="hint" className="hint">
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
    </p>
  );
}
