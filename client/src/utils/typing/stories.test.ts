import { expect, it } from "vitest";
import { stories } from "./stories";
import { describeLine, analyzeLine } from "./practice";
import { splitTextIntoLines } from "./textSplitting";
import { keyName } from "@/utils/korean/keys";
it("keeps each original story typeable in bounded Korean lines", () => {
  expect(new Set(stories.map((s) => s.id)).size).toBe(stories.length);
  for (const story of stories) {
    const lines = splitTextIntoLines(story.targetText, 35);
    expect(lines.join(" ")).toBe(story.targetText);
    for (const text of lines) {
      expect(text.length).toBeLessThanOrEqual(35);
      const line = describeLine(text);
      expect(line.strokes.every((k) => keyName(k))).toBe(true);
      expect(analyzeLine(line, text).complete).toBe(true);
    }
  }
});
