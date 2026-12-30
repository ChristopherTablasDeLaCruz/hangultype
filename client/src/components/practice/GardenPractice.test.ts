import { effectiveHints, GuidanceStatus } from "./Hints";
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
    guidance: lineGuidance(target, line, false),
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

it.each([
  ["아", "ㅇ", "D → K"],
  ["과", "고", "R → H → K"],
  ["앉", "안", "D → K → S → W"],
  ["밖", "바", "Q → K → Shift + R"],
  ["일기", "읽", "D → L → F → R → L"],
])("only suggests extending a live block for %s", (goal, partial, sequence) => {
  const target = describeLine(goal);
  const live = updateRun(
    newRun(target),
    target,
    partial,
    true,
    "insertCompositionText",
    1,
  );
  expect(live.line.partial).toBe(true);
  const stopped = updateRun(live, target, partial, false, "compositionend", 2);
  expect(stopped.errors).toBe(0);
  const correction = lineGuidance(target, stopped.line, false);
  expect(correction.keys).toEqual(["backspace"]);
  expect(correction.message).toContain("Backspace over " + partial);
  expect(correction.message).toContain(goal + " in one go with " + sequence);
  const reset = updateRun(
    stopped,
    target,
    "",
    false,
    "deleteContentBackward",
    3,
  );
  expect(lineGuidance(target, reset.line, false)).toEqual(
    lineGuidance(target, newRun(target).line, false),
  );
});

it("gives the exact replacement keys for a wrong shifted letter or a gap", () => {
  expect(hint("ㄲ", "ㄱ")).toMatch(/Backspace.*ㄲ.*Shift \+ R/);
  expect(hint("아 이", "아ㅇ")).toMatch(/Backspace.*Space/);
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

it("keeps corrections and IME commit cues available with typing hints off", () => {
  const props = {
    guidance: { keys: ["ㅏ"] },
    stroke: "ㅏ",
    hiddenCue: true,
    commit: false,
    done: false,
    invalid: false,
  };
  expect(cue(props)).not.toMatch(/K|ㅏ/);
  expect(cue({ ...props, invalid: true })).toContain("Backspace");
  expect(cue({ ...props, commit: true })).toContain("Enter");
});

describe("recovering a separated final vowel in lesson 2.3.1", () => {
  const prefix = "ㄲ ㄸ 까 따 꼬 또 끼 띠 꾸 꼬리 까치 따다 또 ";
  const target = describeLine(prefix + "까치");

  it.each([true, false])(
    "keeps Backspace after removing ㅣ (composing=%s)",
    (composing) => {
      let run = newRun(target);
      function edit(suffix: string, type: string, live: boolean) {
        run = updateRun(
          run,
          target,
          prefix + suffix,
          live,
          type,
          run.total + 100,
        );
        const { line } = run;
        const guidance = lineGuidance(target, line, false);
        return {
          keys: guidance.keys,
          text: cue({
            guidance,
            stroke: target.strokes[line.matched],
            invalid: line.invalid,
            commit: false,
            done: false,
          }),
        };
      }
      const broken = edit("깣ㅣ", "insertCompositionText", true);
      expect(broken.keys).toEqual(["backspace"]);
      expect(broken.text).toMatch(
        /Backspace.*깣ㅣ.*까치.*Shift \+ R → K → C → L/,
      );
      const errors = run.errors;
      const remaining = edit("깣", "deleteContentBackward", composing);
      expect(remaining.keys).toEqual(["backspace"]);
      expect(remaining.text).toContain("Backspace over 깣.");
      expect(run.line.invalid).toBe(true);
      expect(edit("", "deleteContentBackward", false).keys).toEqual(["shift"]);
      expect(edit("ㄲ", "insertCompositionText", true).keys).toEqual(["ㅏ"]);
      expect(edit("까", "insertCompositionText", true).keys).toEqual(["ㅊ"]);
      const active = edit("깣", "insertCompositionText", true);
      expect(active.keys).toEqual(["ㅣ"]);
      expect(active.text).toMatch(/L for ㅣ.*까치.*ㅊ/);
      edit("까치", "insertCompositionText", true);
      expect(run.end).toBe(0);
      edit("까치", "compositionend", false);
      expect(run.end).toBeGreaterThan(0);
      expect(run.errors).toBe(errors);
    },
  );

  it("changes the hint when composition ends before the vowel", () => {
    const live = updateRun(
      newRun(target),
      target,
      prefix + "깣",
      true,
      "insertCompositionText",
      1000,
    );
    expect(lineGuidance(target, live.line, true).message).toContain(
      "Release Shift, then press L",
    );
    const committed = updateRun(
      live,
      target,
      live.value,
      false,
      "compositionend",
      1001,
    );
    expect(lineGuidance(target, committed.line, false).keys).toEqual([
      "backspace",
    ]);
    expect(committed.errors).toBe(0);
    const shorter = updateRun(
      committed,
      target,
      prefix + "까",
      false,
      "deleteContentBackward",
      1100,
    );
    expect(lineGuidance(target, shorter.line, false).keys).toEqual(["ㅊ"]);
  });
  it("preserves Shift guidance for a shifted next vowel", () => {
    const line = describeLine("아예");
    // ㅇ as a final is temporarily attached to 아.
    const guidance = lineGuidance(line, analyzeLine(line, "앙"), false);
    expect(guidance.keys).toEqual(["shift"]);
    expect(guidance.message).toContain("Shift + P");
  });
});

it("keeps prior help visible when a learner switches to independent practice", () => {
  for (const mode of ["request", "off"] as const) {
    expect(
      renderToStaticMarkup(createElement(GuidanceStatus, { mode, used: true })),
    ).toContain("Guided attempt");
    expect(
      renderToStaticMarkup(
        createElement(GuidanceStatus, { mode, used: false }),
      ),
    ).toContain("Independent practice");
  }
});

it("separates timed results from lesson scores", () => {
  const result = renderToStaticMarkup(
    createElement(CompletionModal, {
      activity: "assessment",
      elapsed: 20000,
      wpm: 33,
      accuracy: 96,
      status: "Saved",
      onTryAgain: vi.fn(),
      review: [],
      onReview: vi.fn(),
      reviewing: false,
    }),
  );
  expect(result).toContain("33 corrected WPM");
  expect(result).toContain("20.0 seconds");
  expect(result).not.toContain("Retry lesson");
});

it("reduces help in thirds and respects explicit settings", () => {
  expect(
    [0, 3, 4, 7, 8, 11].map((done) => effectiveHints("fade", done, 12)),
  ).toEqual(["full", "full", "keys", "keys", "request", "request"]);
  expect(effectiveHints("off", 0, 12)).toBe("off");
});
