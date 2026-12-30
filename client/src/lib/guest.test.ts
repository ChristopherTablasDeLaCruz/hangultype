import { expect, it, vi, afterEach } from "vitest";
import { guestHistory, enableHistory, clearHistory, saveGuest } from "./guest";
import { describeLine, newRun } from "@/utils/typing/practice";
import { warmups } from "@/utils/typing/warmups";

afterEach(() => {
  vi.unstubAllGlobals();
});
const run = {
  ...newRun(describeLine("아")),
  start: 1000,
  end: 5000,
  total: 4,
  errors: 1,
};
it("keeps only opted-in summary fields and replaces retries", () => {
  let raw: string | null = null;
  vi.stubGlobal("localStorage", {
    getItem: () => raw,
    setItem: (_: string, v: string) => (raw = v),
    removeItem: () => (raw = null),
  });
  saveGuest(warmups[0], run);
  expect(raw).toBeNull();
  enableHistory();
  for (const r of [run, { ...run, pasted: true }, { ...run, end: 1010 }])
    saveGuest(warmups[0], r);
  saveGuest({ ...warmups[1], activity: "assessment" }, run);
  expect(guestHistory()).toEqual([
    { id: "vowels", accuracy: 75, wpm: 12, day: "1970-01-01" },
  ]);
  saveGuest(warmups[0], { ...run, errors: 0 });
  expect(guestHistory()?.map((r) => r.accuracy)).toEqual([100]);
  clearHistory();
  expect(guestHistory()).toBeNull();
});
it("does not overwrite damaged or inaccessible storage", () => {
  vi.stubGlobal("localStorage", { getItem: () => "[{}]" });
  expect(() => guestHistory()).toThrow();
  expect(saveGuest(warmups[0], run)).toContain("Couldn’t save");
});
