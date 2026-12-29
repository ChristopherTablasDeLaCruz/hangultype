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

export function keyName(char: string) {
  if (char === " ") return "Space";
  const base = doubleConsonantMappings[char] ?? shiftVowelMappings[char];
  return base ? "Shift + " + keyNames[base] : keyNames[char];
}
