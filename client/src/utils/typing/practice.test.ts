import { describe, expect, it } from "vitest";
import { normalizeHangul } from "../korean/decomposition";
import { calculateTimedWPM, calculateKeystrokeAccuracy } from "./accuracy";
import {
  analyzeLine,
  describeLine,
  lineGuidance,
  newRun,
  progressPercent,
  reviewCharacters,
  updateRun,
} from "./practice";

describe("input-driven scoring", () => {
  const vowels = describeLine("ㅗ ㅓ");

  it("reports Latin input immediately and clears the warning on correction", () => {
    const bad = updateRun(
      newRun(vowels),
      vowels,
      "h",
      false,
      "insertText",
      1000,
    );
    expect(bad.warning).toBe(true);
    expect(
      updateRun(bad, vowels, "h", false, "compositionend", 1001),
    ).toMatchObject({ warning: true, total: 1, errors: 1 });
    expect(calculateKeystrokeAccuracy(bad.total, bad.errors)).toBe(0);
    expect(progressPercent(0, bad.line, 3, false)).toBe(0);
    const cleared = updateRun(
      bad,
      vowels,
      "",
      false,
      "deleteContentBackward",
      2000,
    );
    expect(cleared).toMatchObject({ warning: false, total: 1, errors: 1 });
    const fixed = updateRun(
      cleared,
      vowels,
      "ㅗ",
      true,
      "insertCompositionText",
      3000,
    );
    expect(fixed).toMatchObject({
      total: 2,
      errors: 1,
      warning: false,
      misses: ["ㅗ"],
    });
    expect(calculateKeystrokeAccuracy(fixed.total, fixed.errors)).toBe(50);
    expect(progressPercent(0, fixed.line, 3, false)).toBe(33);
    expect(
      updateRun(bad, vowels, "ㅗ", true, "insertCompositionText", 3000).warning,
    ).toBe(false);
  });

  it("ignores empty deletes and records actual edits without keydown", () => {
    const empty = updateRun(
      newRun(vowels),
      vowels,
      "",
      false,
      "deleteContentBackward",
      900,
    );
    expect(empty.start).toBe(0);
    const first = updateRun(empty, vowels, "ㅗ", false, "insertText", 1000);
    const result = updateRun(first, vowels, "ㅗ ㅓ", false, "insertText", 4000);
    expect(result).toMatchObject({
      total: 3,
      start: 1000,
      end: 4000,
      errors: 0,
    });
    expect(
      updateRun(result, vowels, "", false, "deleteContentBackward", 5000),
    ).toBe(result);
  });

  it("flags paste for practice-only treatment", () => {
    const run = updateRun(
      newRun(vowels),
      vowels,
      "ㅗ ㅓ",
      false,
      "insertFromPaste",
      1000,
    );
    expect(run.pasted).toBe(true);
  });

  it("rounds positive speed ties up", () => {
    expect(calculateTimedWPM(41, 24000)).toBe(21);
  });

  it("reserves 100% for the last committed line", () => {
    expect(
      progressPercent(997, analyzeLine(vowels, "ㅗ ㅓ"), 1000, false),
    ).toBe(99);
    expect(progressPercent(997, analyzeLine(vowels, "ㅗ ㅓ"), 1000, true)).toBe(
      100,
    );
  });
});

describe("IME snapshots", () => {
  it("keeps both corrected misses and the final score through a vowel commit", () => {
    const target = describeLine("ㅗ ㅓ");
    let run = newRun(target);
    let time = 1000;
    function input(value: string, type: string, composing = false) {
      time += 200;
      run = updateRun(run, target, value, composing, type, time);
    }

    for (let i = 0; i < 2; i++) {
      input("h", "insertText");
      input("", "deleteContentBackward");
    }
    input("ㅗ", "insertCompositionText", true);
    input("ㅗ", "compositionend");
    input("ㅗ ", "insertText");
    input("ㅗ ㅓ", "insertCompositionText", true);
    expect(run.end).toBe(0);
    expect(progressPercent(0, run.line, 3, !!run.end)).toBe(99);
    expect(calculateKeystrokeAccuracy(run.total, run.errors)).toBe(60);

    input("ㅗ ㅓ", "compositionend");
    const committed = run;
    expect(committed).toMatchObject({ end: time, total: 5, errors: 2 });
    expect(progressPercent(0, run.line, 3, !!run.end)).toBe(100);
    expect(reviewCharacters(run.misses)).toEqual(["ㅗ"]);
    input("ㅗ ㅓ", "insertFromComposition");
    expect(run).toBe(committed);
  });

  it.each([
    ["과", ["ㄱ", "고", "과"]],
    ["닭", ["ㄷ", "다", "달", "닭"]],
    ["하나", ["ㅎ", "하", "한", "하나"]],
    ["일기", ["ㅇ", "이", "일", "읽", "일기"]],
    ["밖", ["ㅂ", "바", "밖"]],
    ["읽어", ["ㅇ", "이", "일", "읽", "읽ㅇ", "읽어"]],
  ] as const)("tracks every step of %s without false errors", (text, steps) => {
    const target = describeLine(text);
    let run = newRun(target);
    steps.forEach((value, i) => {
      run = updateRun(
        run,
        target,
        value,
        true,
        "insertCompositionText",
        1000 + i,
      );
      expect(run.line.invalid).toBe(false);
      expect(run.line.matched).toBe(i + 1);
      expect(run.end).toBe(0);
      expect(run.errors).toBe(0);
      if (value !== text) {
        expect(
          lineGuidance(target, run.line, true, run.locked).keys,
        ).not.toContain("backspace");
      }
    });
    const result = updateRun(run, target, text, false, "compositionend", 2000);
    expect(result).toMatchObject({ total: steps.length, errors: 0, end: 2000 });
  });

  it("handles same-length deletion and multiple inserted jamo", () => {
    const target = describeLine("관광");
    const first = updateRun(
      newRun(target),
      target,
      "관",
      true,
      "insertCompositionText",
      1,
    );
    const shorter = updateRun(
      first,
      target,
      "고",
      true,
      "insertCompositionText",
      2,
    );
    expect(shorter.total).toBe(4);
    expect(lineGuidance(target, shorter.line, false, null).keys).toEqual([
      "ㅏ",
    ]);
    expect(
      lineGuidance(target, analyzeLine(target, "관과"), false, null).keys,
    ).toEqual(["ㅇ"]);
  });

  it("clears a corrupt compound slot before guiding its second key again", () => {
    const target = describeLine("과");
    let run = updateRun(newRun(target), target, "고ㅓ", true, "", 1);
    run = updateRun(run, target, "고", true, "", 2);
    expect(lineGuidance(target, run.line, false, run.locked).keys).toEqual([
      "backspace",
    ]);
    run = updateRun(run, target, "ㄱ", true, "", 3);
    run = updateRun(run, target, "고", true, "", 4);
    expect(lineGuidance(target, run.line, false, run.locked).keys).toEqual([
      "ㅏ",
    ]);
  });

  it("requires the actual syllable boundaries and disallows extra input", () => {
    const target = describeLine("하나");
    for (const value of ["ㅎㅏㄴㅏ", "한ㅏ", "하나!", "햐"]) {
      const line = analyzeLine(target, value);
      expect(line.complete).toBe(false);
      expect(lineGuidance(target, line, false, null).keys).toEqual([
        "backspace",
      ]);
    }
  });

  it("accepts canonical decompositions without joining standalone drill keys", () => {
    expect(normalizeHangul("한글 ᄀ ᅡ ᆰ ㄱㅏ")).toBe("한글 ㄱ ㅏ ㄺ ㄱㅏ");
    expect(
      analyzeLine(describeLine("한글"), "한글".normalize("NFD")).complete,
    ).toBe(true);
  });
});

describe("personal review", () => {
  it("records the intended syllable and excludes spaces and extra text", () => {
    const target = describeLine("가 닭");
    const result = updateRun(
      newRun(target),
      target,
      "갸.달ㅁ!",
      false,
      "",
      1000,
    );
    expect(result.misses).toEqual(["가", "닭"]);
  });

  it("prioritizes frequent misses, breaking ties in first-seen order", () => {
    expect(
      reviewCharacters(["가", "과", "과", "나", "다", "라", "마", "바"]),
    ).toEqual(["과", "가", "나", "다", "라", "마"]);
    expect(reviewCharacters([])).toEqual([]);
  });
});

describe("composition corrections", () => {
  it.each([
    ["과", "괘", "고", "ㅏ"],
    ["닭", "닮", "달", "ㄱ"],
    ["ㅘ", "ㅙ", "ㅗ", "ㅏ"],
  ])(
    "guides the second stroke of %s after undoing a wrong compound",
    (text, wrong, partial, key) => {
      const target = describeLine(text);
      const bad = updateRun(
        newRun(target),
        target,
        wrong,
        true,
        "insertCompositionText",
        1000,
      );
      const undone = updateRun(
        bad,
        target,
        partial,
        true,
        "insertCompositionText",
        1100,
      );
      expect(undone.errors).toBe(1);
      expect(
        lineGuidance(target, undone.line, false, undone.locked).keys,
      ).toEqual([key]);
    },
  );

  it.each([
    ["하", "ㅎㅏ", 1],
    ["하나", "ㅎㅏㄴㅏ", 1],
    ["한글", "한ㄱㅡㄹ", 4],
    ["하나", "한ㅏ", 3],
  ])(
    "stops progress at the first broken syllable boundary in %s",
    (text, value, earned) => {
      const target = describeLine(text);
      const run = updateRun(
        newRun(target),
        target,
        value,
        false,
        "insertText",
        1000,
      );
      expect(run.line.invalid).toBe(true);
      expect(run.line.matched).toBe(earned);
      expect(run.errors).toBeGreaterThan(0);
      expect(run.end).toBe(0);
    },
  );
});
