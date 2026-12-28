import { expect, it } from "vitest";
import { lessonIndex } from "./lessonIndex";

it("keeps the original starting lesson even if the catalog is reordered", () => {
  expect(lessonIndex([{ id: "intro" }, { id: "1.1.1" }], null)).toBe(1);
  expect(lessonIndex([{ id: "intro" }], null)).toBe(0);
});

it("never redirects an explicit unknown ID to another lesson", () => {
  expect(lessonIndex([{ id: "1.1.1" }], "missing")).toBe(-1);
  expect(lessonIndex([], null)).toBe(-1);
});
