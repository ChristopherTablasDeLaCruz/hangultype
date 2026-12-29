import type { Lesson } from "@/types/lesson";

// Local practice only. These IDs are never submitted as curriculum IDs.
function warmup(
  id: string,
  title: string,
  targetText: string,
  lessonNumber: number,
): Lesson {
  return {
    id,
    title,
    targetText,
    lessonNumber,
    phase: lessonNumber === 3 ? "syllables" : "foundation",
    unit: 1,
    difficulty: 1,
    description: "",
    instructions:
      "Type both " + title.toLowerCase() + " with a space in between.",
    focusKeys: targetText.split(" "),
  };
}

export const warmups = [
  warmup("vowels", "Vowels", "ㅗ ㅓ", 1),
  warmup("consonants", "Consonants", "ㄱ ㄴ", 2),
  warmup("syllables", "Syllables", "가 나", 3),
];

export function getWarmup(id: string) {
  const index = warmups.findIndex((lesson) => lesson.id === id);
  if (index < 0) return;
  return { lesson: warmups[index], next: warmups[index + 1] };
}
