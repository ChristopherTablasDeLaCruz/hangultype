import type { Lesson } from "@/types/lesson";
import { describeLine } from "@/utils/typing/practice";

const levels = ["learning", "proficient", "mastered"] as const;
type Level = (typeof levels)[number];
interface Evidence {
  observations: number;
  correct: number;
  accuracy: number | null;
  attempts: number;
  days: number;
}
interface Skill {
  level: Level;
  best: Level;
  overall: Evidence;
  independent: Evidence;
}
export interface Dashboard {
  daily?: { day: string; lessons: number };
  lastReview?: {
    key: string;
    day: string;
    total: number;
    correct: number;
    independent: boolean;
    outcome: "advanced" | "retry" | "unchanged";
    due: string | null;
  } | null;
  review?: {
    due: number;
    items: {
      id: string;
      key: string;
      accuracy: number;
      observations: number;
      ready: boolean;
      due: string;
      reviews: number;
    }[];
  };
  records?: {
    id: string;
    title: string;
    day: string;
    wpm: number;
    accuracy: number;
    version: string;
  }[];
  version: "stroke-v1";
  window: number;
  attempts: number;
  total: number;
  attributed: number;
  skills: Record<string, Skill>;
  recent: {
    lesson: string;
    day: string;
    wpm: number;
    accuracy: number;
    independent: boolean;
  }[];
}

function count(n: number) {
  return Number.isSafeInteger(n) && n >= 0;
}
function valid(e: Evidence) {
  return (
    e &&
    count(e.observations) &&
    count(e.correct) &&
    e.correct <= e.observations &&
    count(e.attempts) &&
    count(e.days) &&
    (e.observations === 0
      ? e.accuracy === null
      : typeof e.accuracy === "number" && e.accuracy >= 0 && e.accuracy <= 100)
  );
}
export function parseDashboard(data: Dashboard) {
  if (
    !data ||
    data.version !== "stroke-v1" ||
    !count(data.attempts) ||
    !count(data.total) ||
    !count(data.attributed) ||
    data.attributed > data.total ||
    !count(data.window) ||
    (data.daily !== undefined &&
      (!data.daily ||
        typeof data.daily.day !== "string" ||
        !count(data.daily.lessons))) ||
    (data.lastReview != null &&
      (typeof data.lastReview.key !== "string" ||
        data.lastReview.key.length !== 1 ||
        typeof data.lastReview.day !== "string" ||
        !count(data.lastReview.total) ||
        !count(data.lastReview.correct) ||
        data.lastReview.correct > data.lastReview.total ||
        typeof data.lastReview.independent !== "boolean" ||
        !["advanced", "retry", "unchanged"].includes(data.lastReview.outcome) ||
        (data.lastReview.due !== null &&
          typeof data.lastReview.due !== "string"))) ||
    (data.review !== undefined &&
      (!data.review ||
        !count(data.review.due) ||
        !Array.isArray(data.review.items) ||
        !data.review.items.every(
          (r) =>
            r &&
            typeof r.id === "string" &&
            typeof r.key === "string" &&
            r.key.length === 1 &&
            count(r.observations) &&
            Number.isFinite(r.accuracy) &&
            typeof r.ready === "boolean" &&
            typeof r.due === "string",
        ))) ||
    !data.skills ||
    Array.isArray(data.skills) ||
    typeof data.skills !== "object" ||
    !Object.entries(data.skills).every(
      ([key, s]) =>
        key.length === 1 &&
        s &&
        levels.includes(s.level) &&
        levels.includes(s.best) &&
        valid(s.overall) &&
        s.overall.observations > 0 &&
        valid(s.independent),
    ) ||
    (data.records !== undefined &&
      (!Array.isArray(data.records) ||
        !data.records.every(
          (r) =>
            r &&
            typeof r.id === "string" &&
            typeof r.day === "string" &&
            typeof r.title === "string" &&
            r.version === "fixed-v1" &&
            count(r.wpm) &&
            Number.isFinite(r.accuracy),
        ))) ||
    !Array.isArray(data.recent) ||
    !data.recent.every(
      (r) =>
        r &&
        typeof r.lesson === "string" &&
        typeof r.day === "string" &&
        count(r.wpm) &&
        Number.isFinite(r.accuracy) &&
        typeof r.independent === "boolean",
    )
  )
    throw new Error("Invalid dashboard");
  return data;
}

export function priority(data: Dashboard) {
  return Object.keys(data.skills).sort((a, b) => {
    const x = data.skills[a],
      y = data.skills[b];
    return (
      levels.indexOf(x.level) - levels.indexOf(y.level) ||
      y.overall.observations -
        y.overall.correct -
        (x.overall.observations - x.overall.correct) ||
      x.overall.observations - y.overall.observations
    );
  })[0];
}

export function practiceFor(key: string, lessons: Lesson[]) {
  return (
    lessons.find(
      (l) =>
        l.focusKeys.includes(key) &&
        describeLine(l.targetText).strokes.includes(key),
    ) ?? lessons.find((l) => describeLine(l.targetText).strokes.includes(key))
  );
}

export function recentResults(
  rows: Dashboard["recent"],
  help: string,
  lesson: string,
) {
  return rows.filter(
    (row) =>
      (help === "all" || row.independent === (help === "independent")) &&
      (!lesson || row.lesson === lesson),
  );
}
