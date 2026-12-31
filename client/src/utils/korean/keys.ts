import {
  doubleConsonantMappings,
  qwertyToKorean,
  shiftVowelMappings,
} from "./mappings";

const keyNames = Object.fromEntries(
  Object.entries(qwertyToKorean).map(([code, char]) => [char, code.slice(3)]),
);

export const shiftedKeys = Object.fromEntries(
  Object.entries({ ...doubleConsonantMappings, ...shiftVowelMappings }).map(
    ([shifted, base]) => [base, shifted],
  ),
);

export const punctuation: Record<string, string> = {
  "1": "!",
  "2": "@",
  "3": "#",
  "4": "$",
  "5": "%",
  "6": "^",
  "7": "&",
  "8": "*",
  "9": "(",
  "0": ")",
  "-": "_",
  ";": ":",
  "'": '"',
  "/": "?",
  ",": "<",
  ".": ">",
};
const symbolKeys = Object.fromEntries(
  Object.entries(punctuation).map(([key, value]) => [value, key]),
);

export function keyName(char: string) {
  if (char === " ") return "Space";
  if (punctuation[char]) return char;
  if (symbolKeys[char]) return "Shift + " + symbolKeys[char];
  const base = doubleConsonantMappings[char] ?? shiftVowelMappings[char];
  return base ? "Shift + " + keyNames[base] : keyNames[char];
}

const fingers = [
  ["QAZ1", "left", "pinky", "A"],
  ["WSX2", "left", "ring finger", "S"],
  ["EDC3", "left", "middle finger", "D"],
  ["RFVTGB45", "left", "index finger", "F"],
  ["YHNUJM67", "right", "index finger", "J"],
  ["IK,8", "right", "middle finger", "K"],
  ["OL.9", "right", "ring finger", "L"],
  ["P;/'0-", "right", "pinky", ";"],
] as const;

export function fingerCue(stroke: string, ko = false) {
  if (stroke === " ")
    return {
      key: "Space",
      left: "thumb",
      right: "thumb",
      instruction: ko
        ? "엄지로 스페이스바를 누르세요."
        : "Tap Space with either thumb. Keep your fingers on the home row.",
    };
  if (stroke === "backspace")
    return { key: "Backspace", right: "pinky", left: undefined };
  const name = keyName(stroke);
  const key = name?.slice(-1);
  const placement = key && fingers.find(([letters]) => letters.includes(key));
  if (!placement) return;
  const [, side, finger, home] = placement;
  const anchor = side === "left" ? "F" : "J";
  const other = side === "left" ? "right" : "left";
  const shifted = name.startsWith("Shift");
  let instruction: string;
  if (key === anchor) {
    instruction = `Feel the bump on ${key} with your ${side} index finger and press down.`;
  } else if (key === home) {
    instruction = `Keep your ${side} index finger on ${anchor}. Tap ${key} with your ${finger}.`;
  } else {
    const direction = "QWERTYUIOP1234567890-".includes(key)
      ? "up"
      : "ZXCVBNM,./".includes(key)
        ? "down"
        : key === "G" || key === "'"
          ? "right"
          : "left";
    instruction = `Move your ${side} ${finger} ${direction} from ${home} to ${key}.`;
  }
  if (shifted)
    instruction = `Hold ${other} Shift with your pinky. ` + instruction;
  if (ko) {
    const label = {
      "index finger": "검지",
      "middle finger": "중지",
      "ring finger": "약지",
      pinky: "새끼손가락",
    }[finger];
    const from = key === home ? "" : home + "에서 ";
    instruction =
      (shifted ? "반대쪽 새끼손가락으로 Shift를 누른 채 " : "") +
      (side === "left" ? "왼손" : "오른손") +
      " " +
      label +
      "로 " +
      from +
      key +
      " 키를 누르세요.";
  }
  return {
    key,
    left: side === "left" ? finger : shifted ? "pinky" : undefined,
    right: side === "right" ? finger : shifted ? "pinky" : undefined,
    shiftSide: shifted ? other : undefined,
    instruction,
  };
}
