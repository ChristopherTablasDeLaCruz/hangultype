import { it, expect } from "vitest";
import { placement } from "./placement";
import { newRun, describeLine } from "./practice";
import { warmups } from "./warmups";
const run = {
  ...newRun(describeLine("아")),
  start: 100,
  end: 30100,
  total: 30,
  errors: 3,
  buckets: { ㅗ: { correct: 4, errors: 2 }, ㅏ: { correct: 23, errors: 1 } },
};
it("targets repeated errors before recommending a harder stage", () => {
  expect(placement(run, false, warmups)?.lesson.id).toBe("vowels");
  const good = {
    ...run,
    errors: 0,
    buckets: { ㅏ: { correct: 30, errors: 0 } },
  };
  expect(
    placement(good, false, [...warmups, { ...warmups[2], phase: "sentences" }])
      ?.lesson.phase,
  ).toBe("sentences");
});
it("declines placement without enough independent evidence", () => {
  expect(placement(run, true, warmups)).toBeUndefined();
  for (const changes of [
    { pasted: true },
    { end: 300 },
    { buckets: {} },
    { total: 900 },
  ]) {
    expect(placement({ ...run, ...changes }, false, warmups)).toBeUndefined();
  }
});
