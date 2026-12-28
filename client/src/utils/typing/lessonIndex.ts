import type { Lesson } from "@/types/lesson";

export function lessonIndex(lessons: Pick<Lesson, "id">[], id: string | null) {
  const index = lessons.findIndex((lesson) => lesson.id === (id || "1.1.1"));
  return !id && index < 0 && lessons.length ? 0 : index;
}
