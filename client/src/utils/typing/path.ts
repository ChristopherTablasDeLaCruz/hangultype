import type { Lesson } from "@/types/lesson";

export function learningPath(lessons: Lesson[], completed?: string[]) {
  const done = new Set(completed);
  const groups = new Map<string, Lesson[]>();
  for (const lesson of lessons) {
    const key = lesson.phase + "/" + lesson.unit;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(lesson);
  }
  const next = lessons.find((lesson) => !done.has(lesson.id));
  return {
    done,
    recommendation: next ?? lessons[0],
    action: !next
      ? "Revisit"
      : !completed
        ? "Try"
        : done.size
          ? "Continue"
          : "Start",
    units: Array.from(groups.values(), (items) => ({
      phase: items[0].phase,
      number: items[0].unit,
      title: items.find((lesson) => lesson.unitTitle)?.unitTitle,
      items,
      count: completed ? items.filter((l) => done.has(l.id)).length : undefined,
    })),
  };
}
