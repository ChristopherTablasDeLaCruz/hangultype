import { useKoreanStory } from "./StoryLanguage";
interface PerformanceStatsProps {
  wpm: number;
  accuracy: number;
  progress: number;
}

export function PerformanceStats({
  wpm,
  accuracy,
  progress,
}: PerformanceStatsProps) {
  const ko = useKoreanStory();
  return (
    <div className="effort">
      <progress
        value={progress}
        max="100"
        aria-label={ko ? "진행률" : "Lesson progress"}
      />
      <strong>
        {progress}% {ko ? "완료" : "done"}
      </strong>
      <details>
        <summary>
          {ko ? "정확도 " + accuracy + "%" : accuracy + "% accuracy"}
        </summary>
        <p>
          {ko
            ? "분당 " + wpm + "단어 · 천천히 입력하세요."
            : wpm + " words per minute. Take your time. Backspace is free!"}
        </p>
      </details>
    </div>
  );
}
