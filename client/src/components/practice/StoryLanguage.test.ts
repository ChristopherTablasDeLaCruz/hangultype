import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import {
  analyzeLine,
  describeLine,
  lineGuidance,
} from "@/utils/typing/practice";
import { KoreanStory } from "./StoryLanguage";
import { GuidanceMessage } from "./GuidanceMessage";
import { CompletionModal } from "./CompletionModal";

function hint(
  text: string,
  typed: string,
  composing = true,
  hiddenCue = false,
) {
  const target = describeLine(text);
  const line = analyzeLine(target, typed, composing);
  return renderToStaticMarkup(
    createElement(
      KoreanStory.Provider,
      { value: true },
      createElement(GuidanceMessage, {
        guidance: lineGuidance(target, line, false),
        stroke: target.strokes[line.matched],
        fingers: true,
        commit: false,
        done: false,
        invalid: line.invalid,
        hiddenCue,
      }),
    ),
  ).replace(/<[^>]*>/g, "");
}
it("keeps Korean finger directions, IME transitions, and recovery in sync", () => {
  expect(hint("작", "")).toContain("왼손 약지로 S에서 W");
  expect(hint("까치", "깣")).toContain("L 키로 ㅣ");
  expect(hint("까치", "깣ㅣ", false)).toContain("Shift + R → K → C → L");
  expect(hint("까치", "깣ㅣ", false, true)).not.toContain("Shift");
});
it("returns to Korean story selection after completion", () => {
  const html = renderToStaticMarkup(
    createElement(
      KoreanStory.Provider,
      { value: true },
      createElement(CompletionModal, {
        story: true,
        reviewing: false,
        review: [],
        status: "",
        accuracy: 97,
        wpm: 18,
        onTryAgain: () => {},
        onReview: () => {},
      }),
    ),
  );
  expect(html).toContain('href="/write?lang=ko"');
  expect(html).toContain("정확도 97%");
});
