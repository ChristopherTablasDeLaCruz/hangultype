import { expect, it } from "vitest";
import { fingerCue } from "./keys";
import { qwertyToKorean } from "./mappings";

it("covers all physical letter keys and opposite-hand Shift", () => {
  for (const key of Object.values(qwertyToKorean))
    expect(fingerCue(key)).toBeTruthy();
  expect(fingerCue("ㅏ")).toMatchObject({
    right: "middle finger",
    instruction:
      "Keep your right index finger on J. Tap K with your middle finger.",
  });
  expect(fingerCue("ㅑ")?.instruction).toContain("up from K to I");
  expect(fingerCue("ㅜ")?.instruction).toContain("down from J to N");
  expect(fingerCue(" ")).toMatchObject({ left: "thumb", right: "thumb" });
  expect(fingerCue("ㄲ")).toMatchObject({
    left: "index finger",
    right: "pinky",
  });
  expect(fingerCue("ㅖ")).toMatchObject({ left: "pinky", right: "pinky" });
});
