import { expect, it } from "vitest";
import { warmups } from "./warmups";
import { learningPath } from "./path";

it("keeps phase-local units distinct and unavailable progress unknown", () => {
  const items = [
    { ...warmups[0], id: "one", unit: 1 },
    { ...warmups[0], id: "two", unit: 1, phase: "words" as const },
  ];
  const fallback = learningPath(items);
  expect(fallback.units.map((u) => u.count)).toEqual([undefined, undefined]);
  expect(fallback.recommendation.id).toBe("one");
  expect(learningPath(items, ["one"]).recommendation.id).toBe("two");
  expect(learningPath(items, ["one", "two"]).action).toBe("Revisit");
});

it("uses the unit's own title and never labels a unit after its first lesson", () => {
  const first = { ...warmups[0], title: "First two vowels", unit: 1 };
  const second = { ...first, id: "second", title: "Tiny words" };
  expect(learningPath([first, second]).units[0].title).toBeUndefined();
  const unitTitle = "First letters, syllables and words";
  expect(learningPath([first, { ...second, unitTitle }]).units[0].title).toBe(
    unitTitle,
  );
});
