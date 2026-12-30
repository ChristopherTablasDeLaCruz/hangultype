import type { Lesson } from "@/types/lesson";

export const stories: Lesson[] = [
  {
    id: "sprout",
    title: "A new leaf",
    targetText:
      "작은 화분에 물을 줘요. 아침에 새잎이 나왔어요. 잎이 두 장이에요.",
  },
  {
    id: "umbrella",
    title: "One umbrella",
    targetText:
      "집에 가는 길에 비가 왔어요. 친구가 노란 우산을 폈어요. 우리는 어깨를 나란히 하고 걸었어요.",
  },
  {
    id: "ticket",
    title: "A ticket to the sea",
    targetText:
      "기차표를 두 장 샀어요. 동생과 창가에 앉아서 김밥을 나눠 먹었어요. 긴 터널을 지나자 파란 바다가 보였어요.",
  },
].map((story, i) => ({
  ...story,
  phase: "advanced",
  unit: 0,
  lessonNumber: i + 1,
  description: "",
  instructions: "Type each line, including spaces and punctuation.",
  difficulty: 1,
  focusKeys: [],
}));
