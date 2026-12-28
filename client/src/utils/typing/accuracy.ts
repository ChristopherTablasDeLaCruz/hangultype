export function calculateWPM(charCount: number, timeInMinutes: number): number {
  if (timeInMinutes <= 0) return 0;
  return calculateTimedWPM(charCount, timeInMinutes * 60_000);
}

export function calculateTimedWPM(strokes: number, elapsedMs: number) {
  return elapsedMs > 0 ? Math.round((strokes * 12_000) / elapsedMs) : 0;
}

export function calculateKeystrokeAccuracy(
  totalKeys: number,
  errorCount: number,
): number {
  if (totalKeys === 0) return 100;
  const accuracy = ((totalKeys - errorCount) / totalKeys) * 100;
  return Math.max(0, Math.round(accuracy));
}
