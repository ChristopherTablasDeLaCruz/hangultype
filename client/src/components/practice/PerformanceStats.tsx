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
  return (
    <div className="effort">
      <progress value={progress} max="100" aria-label="Lesson progress" />
      <strong>{progress}% done</strong>
      <details>
        <summary>{accuracy}% accuracy</summary>
        <p>{wpm} words per minute. Take your time. Backspace is free!</p>
      </details>
    </div>
  );
}
