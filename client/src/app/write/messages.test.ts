import { stories } from "@/utils/typing/stories";
import { expect, it } from "vitest";
import { messages } from "./messages";
it("maps each language to the same story IDs and labels the counter", () => {
  for (const t of Object.values(messages)) {
    for (const s of stories) expect(t.titles[s.id]).toBeTruthy();
    expect(t.count(2)).toContain("2");
  }
  expect(messages.ko.count(1)).toBe("1자");
  expect(messages.en.count(1)).toBe("1 character");
});
