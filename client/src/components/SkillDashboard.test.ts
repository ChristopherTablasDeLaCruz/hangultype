import { recentResults } from "@/lib/dashboard";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { it, expect } from "vitest";
import { SkillDashboard } from "./SkillDashboard";
import { type Dashboard } from "@/lib/dashboard";
import { warmups } from "@/utils/typing/warmups";
const empty: Dashboard = {
  version: "stroke-v1",
  window: 20,
  attempts: 0,
  total: 0,
  attributed: 0,
  recent: [],
  skills: {},
};
function render(data: Dashboard) {
  return renderToStaticMarkup(
    createElement(SkillDashboard, { data, lessons: warmups }),
  );
}
it("makes missing evidence explicit", () => {
  expect(render(empty)).toContain("No key evidence yet");
});
it("chooses an observed weak key and shows the evidence behind the practice link", () => {
  const overall = {
    correct: 15,
    observations: 20,
    accuracy: 75,
    attempts: 2,
    days: 1,
  };
  const html = render({
    ...empty,
    attempts: 2,
    total: 20,
    attributed: 20,
    skills: {
      ㅗ: {
        level: "learning",
        best: "proficient",
        overall,
        independent: overall,
      },
    },
    recent: [
      {
        lesson: "one",
        day: "2026-12-01",
        wpm: 12,
        accuracy: 75,
        independent: true,
      },
    ],
  });
  expect(html).toContain("15 of 20 correct");
  expect(html).toContain("90% accuracy");
  expect(html).toContain("12 WPM");
  expect(html).toContain("Practice · Vowels");
});

it("compares the same lesson and help level without inventing empty scores", () => {
  const row = {
    lesson: "one",
    day: "2026-12-01",
    wpm: 12,
    accuracy: 90,
    independent: true,
  };
  const rows = [row, { ...row, lesson: "two" }, { ...row, independent: false }];
  expect(recentResults(rows, "independent", "one")).toEqual([row]);
  expect(recentResults(rows, "guided", "two")).toEqual([]);
});

it("offers a due exercise with an explanation and a lesson fallback", () => {
  expect(render({ ...empty, review: { due: 0, items: [] } })).toContain(
    "Choose a lesson",
  );
  const html = render({
    ...empty,
    review: {
      due: 1,
      items: [
        {
          id: "r1-3132-00",
          key: "ㄲ",
          observations: 12,
          accuracy: 75,
          ready: true,
          due: "2026-12-30",
          reviews: 0,
        },
      ],
    },
  });
  expect(html).toContain("Shift + R");
  expect(html).toContain("activity=r1-3132-00");
  expect(html).toContain("1 due");
  expect(html).toContain('dateTime="2026-12-30"');
  expect(html).toContain('id="records"');
});

it("shows the scheduled outcome separately from total accuracy", () => {
  const html = render({
    ...empty,
    review: { due: 0, items: [] },
    lastReview: {
      key: "ㅓ",
      day: "2026-12-30",
      total: 3,
      correct: 3,
      independent: false,
      outcome: "retry",
      due: "2026-12-31",
    },
  });
  expect(html).toContain("Guided · 3 of 3 correct");
  expect(html).toContain("Due 2026-12-31 UTC");
});

it("keeps earned plants when the current level falls", () => {
  const evidence = {
    correct: 20,
    observations: 25,
    accuracy: 80,
    attempts: 5,
    days: 2,
  };
  const html = render({
    ...empty,
    attempts: 5,
    skills: {
      ㄲ: {
        overall: evidence,
        independent: evidence,
        best: "mastered",
        level: "learning",
      },
    },
  });
  expect(html.match(/✓ Earned/g)).toHaveLength(3);
  expect(render(empty)).not.toContain("✓ Earned");
});
