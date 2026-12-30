import { expect, it } from "vitest";
import { goalMessage } from "./DailyGoal";
it("goals are optional and stop counting down after success", () => {
  expect(goalMessage(3, 0)).toContain("Choose");
  expect(goalMessage(1, 2)).toContain("One more");
  expect(goalMessage(3, 2)).toEqual(goalMessage(2, 2));
});
