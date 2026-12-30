import { it, expect } from "vitest";
import { newRun, describeLine } from "./practice";
import { assessmentResult } from "./assessment";
const run = {
  ...newRun(describeLine("아")),
  start: 1000,
  end: 11000,
  total: 100,
  errors: 10,
};
it("measures a fixed passage once and permits exact thresholds", () => {
  expect(assessmentResult(run, 60, false)).toEqual({ wpm: 72, reason: null });
  expect(
    assessmentResult({ ...run, total: 80, errors: 0 }, 60, false).wpm,
  ).toBe(72);
});
it("rejects assistance and uses unrounded accuracy", () => {
  for (const changes of [
    { pasted: true },
    { end: 10999 },
    { errors: 11, total: 109 },
    { total: 50 },
    { total: 300 },
  ])
    expect(
      assessmentResult({ ...run, ...changes }, 60, false).reason,
    ).toBeTruthy();
  expect(assessmentResult(run, 60, true).reason).toBeTruthy();
});
