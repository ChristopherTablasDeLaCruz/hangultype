import { LessonIntro } from "./LessonIntro";
import { KeyboardWarning } from "./KeyboardWarning";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { keyboardCheck } from "../KeyboardHelp";
import { cue } from "./GuidanceMessage";
import { CompletionModal } from "./CompletionModal";
import { keyName } from "@/utils/korean/keys";
import { getWarmup, warmups } from "@/utils/typing/warmups";
import {
  analyzeLine,
  describeLine,
  lineGuidance,
  newRun,
  updateRun,
} from "@/utils/typing/practice";

describe("first try", () => {
  it("shows a layout cue for Latin input and accepts both single-vowel forms", () => {
    expect(keyboardCheck("h")).toContain("Korean 2-Set");
    expect(keyboardCheck("ㅗ")).toContain("You found");
    expect(keyboardCheck("ᅩ")).toBe(keyboardCheck("ㅗ"));
    expect(keyboardCheck("ㅗㅗ")).not.toContain("You found");
  });

  it("maps shifted keys and spaces without changing two-set composition", () => {
    expect(["ㅗ", "ㅓ", "ㄲ", "ㅖ", " "].map(keyName)).toEqual([
      "H",
      "J",
      "Shift + R",
      "Shift + P",
      "Space",
    ]);
  });
});

function hint(text: string, value: string, commit = false) {
  const target = describeLine(text);
  const line = analyzeLine(target, value);
  return cue({
    guidance: lineGuidance(target, line, false, null),
    expected: target.chars[line.exact],
    stroke: target.strokes[line.matched],
    invalid: line.invalid,
    commit,
    done: false,
  });
}

it("names the next key and distinguishes a partial syllable from an error", () => {
  expect(hint("ㅗ ㅓ", "")).toContain("H for ㅗ");
  expect(hint("ㅗ ㅓ", "ㅗ")).toContain("Space");
  expect(hint("ㅗ ㅓ", "h")).toMatch(/Backspace.*ㅗ/);
  expect(hint("과", "고")).toMatch(/ㅏ.*ㅘ.*K/);
  expect(hint("과", "고ㅏ")).toMatch(/Backspace.*과/);
  expect(hint("과", "과", true)).toContain("Enter");
});

describe("short warm-ups", () => {
  it("uses exact IDs and passes the normal composition gate for all targets", () => {
    expect(getWarmup("1.1.1")).toBeUndefined();
    expect(getWarmup("")).toBeUndefined();
    warmups.forEach((lesson, i) => {
      expect(getWarmup(lesson.id)?.next).toBe(warmups[i + 1]);
      const target = describeLine(lesson.targetText);
      const composing = updateRun(
        newRun(target),
        target,
        lesson.targetText,
        true,
        "insertCompositionText",
        1000,
      );
      expect(composing.end).toBe(0);
      expect(
        updateRun(
          composing,
          target,
          lesson.targetText,
          false,
          "compositionend",
          1100,
        ),
      ).toMatchObject({ end: 1100, errors: 0 });
    });
  });

  it("links warm-ups to each other, then to the curriculum", () => {
    const html = (nextId?: string) =>
      renderToStaticMarkup(
        createElement(CompletionModal, {
          warmup: true,
          reviewing: false,
          wpm: 12,
          accuracy: 60,
          status: "Practice only",
          review: ["ㅗ"],
          nextId,
          onReview: vi.fn(),
          onTryAgain: vi.fn(),
        }),
      );
    expect(html("consonants")).toContain('href="/practice?warmup=consonants"');
    expect(html()).toContain('href="/practice"');
    expect(html()).toContain("Start review");
    expect(html()).not.toContain("autofocus");
  });
});

it("pairs lesson letters with physical keys and keeps a single start action", () => {
  const html = renderToStaticMarkup(
    createElement(LessonIntro, {
      lesson: warmups[0],
      totalLines: 1,
      warmup: true,
      firstStroke: "ㅗ",
      onStart: vi.fn(),
    }),
  );
  expect(html).toMatch(/ㅗ<\/span><kbd>H<\/kbd>/);
  expect(html).toMatch(/ㅓ<\/span><kbd>J<\/kbd>/);
  expect(html.match(/<button/g)).toHaveLength(1);
});

it("keeps the correction in the input description while the English alert is visible", () => {
  const html = renderToStaticMarkup(
    createElement(KeyboardWarning, {
      expected: "ㅗ",
      onClose: vi.fn(),
    }),
  );
  expect(html).toContain('id="hint"');
  expect(html).toContain('role="alert"');
  expect(html).toMatch(/Korean 2-Set.*Backspace.*ㅗ/);
});
