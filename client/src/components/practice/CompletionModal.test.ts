import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { CompletionModal } from "./CompletionModal";

it.each([
  { reviewing: false, title: "Lesson complete" },
  { reviewing: true, title: "Review complete" },
])("keeps IME commit keys off actions on $title", ({ reviewing, title }) => {
  const html = renderToStaticMarkup(
    createElement(CompletionModal, {
      wpm: 24,
      accuracy: 60,
      status: "Guest session",
      review: ["ㅗ"],
      reviewing,
      nextId: "1.1.2",
      onReview: vi.fn(),
      onTryAgain: vi.fn(),
    }),
  );

  // Enter can reach the newly focused element after compositionend.
  expect(html).not.toMatch(/<(button|a)\b[^>]*\bautofocus\b/i);
  expect(html).toMatch(/<h2\b[^>]*\btabindex="-1"/i);
  expect(html).toContain(title);
  expect(html).toContain("Retry lesson");
  expect(html.includes("Start review")).toBe(!reviewing);
});
