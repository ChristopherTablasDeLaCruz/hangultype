import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { fingerCue, shiftedKeys, punctuation } from "@/utils/korean/keys";
import { qwertyToKorean } from "@/utils/korean/mappings";
import { describeLine, newRun, lineGuidance } from "@/utils/typing/practice";
import { handPose } from "./KeyboardHands";
import KoreanKeyboard, { keyCenters as centers } from "./KoreanKeyboard";

function targets(stroke?: string) {
  const cue = stroke ? fingerCue(stroke) : undefined;
  const left = handPose({ centers, cue }, "left");
  const right = handPose({ centers, cue }, "right").map((tip) => ({
    ...tip,
    x: 2 * centers.Space.x - tip.x,
  }));
  return [...left, ...right];
}

it("places resting fingers on ASDF and JKL; with both thumbs over Space", () => {
  const rest = targets();
  [..."ASDF;LKJ"].forEach((key, i) => {
    const tip = rest[i < 4 ? i : i + 1];
    expect(tip.x).toBe(centers[key].x);
    expect(Math.abs(tip.y - centers[key].y)).toBeLessThan(16);
  });
  expect(rest[4].x).toBeLessThan(centers.Space.x);
  expect(rest[9].x).toBeGreaterThan(centers.Space.x);
});

it("lands each highlighted fingertip inside its key including shifted pairs", () => {
  for (const stroke of [
    ...Object.values(qwertyToKorean),
    ...Object.values(shiftedKeys),
    ...Object.keys(punctuation),
    ...Object.values(punctuation),
    "backspace",
    " ",
  ]) {
    const cue = fingerCue(stroke)!;
    const lit = targets(stroke).filter((t) => t.light);
    const keys = cue.shiftSide
      ? [cue.key, cue.shiftSide + " Shift"]
      : [cue.key];
    expect(lit).toHaveLength(keys.length);
    for (const key of keys) {
      const center = centers[key];
      const halfWidth =
        key === "Space"
          ? 180
          : key === "Backspace"
            ? 82.5
            : key.endsWith("Shift")
              ? 60
              : 30;
      expect(
        lit.some(
          (t) =>
            Math.abs(t.x - center.x) < halfWidth &&
            Math.abs(t.y - center.y) < 24,
        ),
        stroke + " → " + key,
      ).toBe(true);
    }
  }
});

it("keeps diagrams out of keys-only mode and shows number keys only when needed", () => {
  const render = (enabled: boolean) =>
    renderToStaticMarkup(
      createElement(KoreanKeyboard, {
        guideKeys: ["ㅏ"],
        activeKeys: [],
        focusKeys: [],
        shiftActive: false,
        stroke: "ㅏ",
        showHands: enabled,
        numberRow: enabled,
      }),
    );
  expect(render(true)).toContain('class="keyboard-hands"');
  expect(render(true)).toContain('data-key="1"');
  expect(render(false)).not.toContain("keyboard-hands");
  expect(render(false)).not.toContain('data-key="1"');
});

it.each([...Object.values(shiftedKeys), ...Object.values(punctuation)])(
  "highlights both Shift keys and the physical key for %s",
  (stroke) => {
    const target = describeLine(stroke);
    for (const showHands of [true, false]) {
      for (const shiftActive of [false, true]) {
        const html = renderToStaticMarkup(
          createElement(KoreanKeyboard, {
            guideKeys: lineGuidance(target, newRun(target).line, shiftActive)
              .keys,
            activeKeys: [],
            focusKeys: [],
            shiftActive,
            stroke,
            showHands,
            numberRow: true,
          }),
        );
        const base = Object.entries({ ...shiftedKeys, ...punctuation }).find(
          ([, char]) => char === stroke,
        )![0];
        expect(html).toContain(
          `data-key="${base.replace("'", "&#x27;")}" data-active="false" data-guide="true"`,
        );
        const shifts = html.match(/data-key="shift"[^>]+/g);
        expect(shifts).toHaveLength(2);
        for (const key of shifts!) {
          expect(key).toContain('data-guide="true"');
          expect(key).toContain(`data-active="${shiftActive}"`);
        }
      }
    }
  },
);
