import { afterEach, expect, it, vi } from "vitest";
import { api } from "./api";
import { callbackDestination } from "./redirect";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: session } }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  session.mockReset();
});

it("keeps identity fields outside lesson JSON and normalizes practice text", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json([
        {
          id: "original",
          title: "Lesson",
          phase: "words",
          content_json: {
            id: "wrong",
            targetText: " 한\n글 ",
            focusKeys: "bad",
          },
        },
      ]),
    ),
  );
  expect(await api.getLessons()).toMatchObject([
    { id: "original", targetText: "한 글", focusKeys: [] },
  ]);
});

it("rejects blank practice targets", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json([
        {
          id: "id",
          phase: "words",
          title: "Test",
          content_json: { targetText: " " },
        },
      ]),
    ),
  );
  await expect(api.getLessons()).rejects.toThrow("Invalid lesson");
});

it("aborts a stalled connection", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_, { signal }) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason));
        }),
    ),
  );
  const result = expect(api.getLessons()).rejects.toMatchObject({
    name: "AbortError",
  });
  await vi.advanceTimersByTimeAsync(15000);
  await result;
});

const payload = {
  lesson_id: "a",
  start_time: 1,
  end_time: 2000,
  total_keystrokes: 4,
  error_count: 1,
};

it("does not save an earlier user's attempt with the new session", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  session.mockResolvedValue({ data: { session: { user: { id: "new" } } } });
  await expect(api.submitAttempt("previous", payload)).rejects.toThrow(
    "Session changed",
  );
  expect(fetch).not.toHaveBeenCalled();
});

it("distinguishes unverified, malformed and failed save responses", async () => {
  session.mockResolvedValue({
    data: { session: { user: { id: "user" }, access_token: "test" } },
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ status: "success", data: { verified: false } }),
    )
    .mockResolvedValueOnce(Response.json({ status: "success", data: {} }))
    .mockResolvedValueOnce(new Response("private details", { status: 500 }));
  vi.stubGlobal("fetch", fetch);
  expect((await api.submitAttempt("user", payload)).data.verified).toBe(false);
  expect(fetch.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: "Bearer test" },
    body: JSON.stringify(payload),
    method: "POST",
  });
  await expect(api.submitAttempt("user", payload)).rejects.toThrow(
    "Invalid save confirmation",
  );
  await expect(api.submitAttempt("user", payload)).rejects.toThrow(
    /^API request failed \(500\)$/,
  );
});

it("keeps auth returns on the app origin", () => {
  const origin = "https://example.org";
  for (const path of [
    null,
    "@other.invalid",
    ".other.invalid",
    "//other.invalid",
    "/\\other.invalid",
  ]) {
    expect(callbackDestination(origin, path).href).toBe(origin + "/lessons");
  }
  expect(callbackDestination(origin, "/practice?lesson=1").href).toBe(
    origin + "/practice?lesson=1",
  );
});

it("preserves intentional spaces in typing drills", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json([
        {
          id: "drill",
          title: "Spaces",
          phase: "foundation",
          content_json: { targetText: "ㅗ  ㅓ" },
        },
      ]),
    ),
  );
  expect((await api.getLessons())[0].targetText).toBe("ㅗ  ㅓ");
});

it("requires a matching v2 receipt and never falls back to an unkeyed save", async () => {
  session.mockResolvedValue({
    data: { session: { user: { id: "user" }, access_token: "test" } },
  });
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      status: "success",
      data: { verified: true, client_submission_id: "other" },
    }),
  );
  vi.stubGlobal("fetch", fetch);
  await expect(
    api.submitAttempt("user", { ...payload, client_submission_id: "original" }),
  ).rejects.toThrow("Invalid save confirmation");
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][0]).toMatch(/\/v2\/attempts$/);
});

it("loads only the active account's dashboard and rejects incomplete evidence", async () => {
  session.mockResolvedValue({
    data: { session: { user: { id: "owner" }, access_token: "abc" } },
  });
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ version: "stroke-v1", skills: {} }));
  vi.stubGlobal("fetch", fetch);
  await expect(api.dashboard("other")).rejects.toThrow("Session changed");
  expect(fetch).not.toHaveBeenCalled();
  await expect(api.dashboard("owner")).rejects.toThrow("Invalid dashboard");
  expect(fetch.mock.calls[0][0]).toMatch(/\/v2\/me\/dashboard$/);
});
