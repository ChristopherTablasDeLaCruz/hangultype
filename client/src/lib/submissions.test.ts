import { afterEach, expect, it, vi } from "vitest";
import { api, ApiError } from "./api";
import { submission, deliver, retryPending } from "./submissions";
import { warmups } from "@/utils/typing/warmups";
import { describeLine, newRun, updateRun } from "@/utils/typing/practice";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function fixture() {
  const line = describeLine("과 닭");
  let run = newRun(line);
  let now = Date.now() - 1000;
  for (const [value, type] of [
    ["ㄴ", "insertText"],
    ["", "deleteContentBackward"],
    ["ㄱ", "insertCompositionText"],
    ["고", "insertCompositionText"],
    ["과", "insertCompositionText"],
    ["과", "compositionend"],
    ["과 닭", "insertText"],
  ]) {
    run = updateRun(run, line, value, false, type, (now += 100));
  }
  return submission(
    run,
    { ...warmups[0], targetText: "과 닭" },
    "request",
    true,
  );
}

it("records only attributable expected keys and reconciles merged edits", async () => {
  const body = await fixture();
  expect(body.strokes).toEqual({
    ㄱ: { correct: 1, errors: 1 },
    ㅗ: { correct: 1, errors: 0 },
    ㅏ: { correct: 1, errors: 0 },
  });
  expect(body.unattributed).toEqual({ correct: 5, errors: 0 });
  expect(body.total_keystrokes).toBe(9);
  expect(JSON.stringify(body)).not.toContain("과");
  expect(body.target_sha256).toHaveLength(64);
  expect(body.client_submission_id).not.toBe(
    (await fixture()).client_submission_id,
  );
});

function storage() {
  const data: Record<string, string> = {};
  vi.stubGlobal(
    "localStorage",
    Object.defineProperties(data, {
      getItem: { value: (k: string) => data[k] },
      setItem: {
        value: (k: string, v: string) => {
          data[k] = v;
        },
      },
      removeItem: {
        value: (k: string) => {
          delete data[k];
        },
      },
    }),
  );
  return data;
}

it("replays an unanswered submission only under the original account", async () => {
  const data = storage();
  const body = await fixture();
  const save = vi
    .spyOn(api, "submitAttempt")
    .mockRejectedValueOnce(new ApiError(503))
    .mockResolvedValueOnce({ status: "success", data: { verified: true } });
  await expect(deliver("one", body)).rejects.toThrow();
  expect(Object.keys(data)).toHaveLength(1);
  expect(await retryPending("two")).toBe(false);
  expect(await retryPending("one")).toBe(true);
  expect(save.mock.calls).toEqual([
    ["one", body],
    ["one", body],
  ]);
  expect(Object.keys(data)).toHaveLength(0);
});

it("does not automatically repeat conflicts", async () => {
  const data = storage();
  vi.spyOn(api, "submitAttempt").mockRejectedValue(new ApiError(409));
  await expect(deliver("one", await fixture())).rejects.toThrow();
  expect(Object.keys(data)).toHaveLength(0);
});

it("expires old queue entries and can still save with storage blocked", async () => {
  const data = storage();
  const save = vi
    .spyOn(api, "submitAttempt")
    .mockRejectedValueOnce(new ApiError(503))
    .mockResolvedValueOnce({ status: "success", data: { verified: true } });
  const body = await fixture();
  await expect(deliver("one", { ...body, end_time: 1 })).rejects.toThrow();
  expect(await retryPending("one")).toBe(false);
  expect(Object.keys(data)).toHaveLength(0);
  vi.stubGlobal("localStorage", undefined);
  await deliver("one", body);
  expect(save).toHaveBeenCalledTimes(2);
});

it("marks assessment summaries with a separate score version", async () => {
  const run = newRun(describeLine("과"));
  const body = await submission(
    run,
    { ...warmups[0], activity: "assessment" },
    "off",
    false,
  );
  expect(body).toMatchObject({
    mode: "assessment",
    scoring_version: "fixed-v1",
    hints_used: false,
  });
});
