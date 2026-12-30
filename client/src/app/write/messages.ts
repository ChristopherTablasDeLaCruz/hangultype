const en = {
  title: "Writing practice",
  note: "Practice at your own pace. These activities don’t save scores.",
  mode: "Writing mode",
  stories: "Stories",
  free: "Free typing",
  prompt: "Type in Korean",
  privacy:
    "HangulType doesn’t save or send this text. Leaving this page may clear your draft.",
  count: (n: number) => n + (n === 1 ? " character" : " characters"),
  cancel: "Cancel",
  erase: "Erase draft",
  clear: "Clear text…",
  back: "Back to lessons",
  titles: {
    sprout: "A new leaf",
    umbrella: "One umbrella",
    ticket: "A ticket to the sea",
  } as Record<string, string>,
};
const ko: typeof en = {
  title: "글쓰기 연습",
  note: "편한 속도로 연습하세요. 점수는 저장되지 않아요.",
  mode: "연습 방식",
  stories: "짧은 이야기",
  free: "자유 타자",
  prompt: "한글로 입력하세요",
  privacy:
    "입력한 글은 저장하거나 전송하지 않아요. 페이지를 나가면 글이 사라질 수 있어요.",
  count: (n) => n + "자",
  cancel: "취소",
  erase: "글 지우기",
  clear: "입력한 글 지우기…",
  back: "수업 목록으로",
  titles: {
    sprout: "새잎",
    umbrella: "우산 하나",
    ticket: "바다로 가는 기차표",
  },
};
export const messages = { en, ko };
