import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Lesson } from "@/types/lesson";
import { api } from "@/lib/api";
import { lessonIndex } from "@/utils/typing/lessonIndex";

export function useLessonProgress() {
  const lessonId = useSearchParams().get("lesson");
  const [lessons, setLessons] = useState<Lesson[]>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.getLessons().then(
      (rows) => {
        if (active) setLessons(rows);
      },
      () => {
        if (active) setError("Could not load lessons. Please try again.");
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const index = lessonIndex(lessons ?? [], lessonId);
  return {
    lesson: lessons?.[index],
    next: index >= 0 ? lessons?.[index + 1] : undefined,
    error:
      error ||
      (lessons && !lessons.length
        ? "No lessons are available yet."
        : lessons && index < 0
          ? "This lesson is unavailable."
          : ""),
  };
}
