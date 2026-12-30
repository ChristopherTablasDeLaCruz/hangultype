import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { warmups } from "@/utils/typing/warmups";
import { phaseProgress, ProfileSummary } from "./ProfileSummary";

function profile(completedCount: number, totalLessonCount: number) {
  return renderToStaticMarkup(
    createElement(ProfileSummary, {
      name: "Mina",
      stats: { completedCount, totalLessonCount, avgWpm: 14, avgAccuracy: 92 },
    }),
  );
}

it("shows the lesson count and keeps both saved averages available", () => {
  const html = profile(7, 12);
  expect(html).toContain("58%");
  expect(html).not.toContain("<details");
  expect(html).toContain("Mina");
  expect(html).toMatch(/<progress [^>]*max="12"[^>]*value="7"/);
  expect(html).toContain("<dt>Accuracy</dt><dd>92%</dd>");
  expect(html).toContain("<dt>Words per minute</dt><dd>14</dd>");
  expect(html).toContain('href="/lessons"');
});

it("distinguishes an empty catalog from starting or finishing the lessons", () => {
  expect(profile(0, 0)).not.toContain("<progress");
  expect(profile(0, 0)).not.toContain("finished every lesson");
  expect(profile(0, 12)).toContain("start your garden");
  expect(profile(12, 12)).toContain("finished every lesson");
});

it("counts current lessons by phase and ignores retired IDs", () => {
  expect(phaseProgress(warmups, new Set(["vowels", "retired"]))).toEqual([
    { phase: "foundation", done: 1, total: 2 },
    { phase: "syllables", done: 0, total: 1 },
  ]);
});
