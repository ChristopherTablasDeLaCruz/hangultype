import { parseDashboard, type Dashboard } from "./dashboard";
import { DBLesson, Lesson } from "@/types/lesson";
import { createClient } from "@/utils/supabase/client";
import { normalizeHangul } from "@/utils/korean/decomposition";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function authHeaders(userId: string) {
  const {
    data: { session },
    error,
  } = await createClient().auth.getSession();
  if (error || !session || session.user.id !== userId)
    throw new Error("Session changed");
  return { Authorization: `Bearer ${session.access_token}` };
}

export class ApiError extends Error {
  constructor(public status: number) {
    super(`API request failed (${status})`);
  }
}

async function fetchJSON<T>(path: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw new ApiError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((s) => typeof s === "string");
}

function mapLesson(row: DBLesson): Lesson {
  const content = row.content_json;
  if (
    typeof row.id !== "string" ||
    !row.id.trim() ||
    typeof row.title !== "string" ||
    typeof content?.targetText !== "string" ||
    !content.targetText.trim() ||
    !["foundation", "syllables", "words", "sentences", "advanced"].includes(
      row.phase,
    )
  ) {
    throw new Error("Invalid lesson data");
  }
  return {
    id: row.id,
    title: row.title,
    description: typeof row.description === "string" ? row.description : "",
    phase: row.phase as Lesson["phase"],
    unit: row.unit,
    unitTitle:
      typeof content.unitTitle === "string"
        ? content.unitTitle.trim()
        : undefined,
    lessonNumber: row.lesson_number,
    difficulty: row.difficulty as Lesson["difficulty"],
    sourceTarget: content.targetText,
    targetText: normalizeHangul(content.targetText)
      .trim()
      .replace(/[^\S ]+/gu, " "),
    instructions:
      typeof content.instructions === "string" ? content.instructions : "",
    focusKeys: strings(content.focusKeys) ? content.focusKeys : [],
    reviewKeys: strings(content.reviewKeys) ? content.reviewKeys : undefined,
  };
}

interface Progress {
  completed_lessons: string[];
  average_wpm: number;
  average_accuracy: number;
}

export const api = {
  assessments() {
    return fetchJSON<{ id: string; title: string; length: number }[]>(
      "/v2/assessments",
    );
  },
  async activity(id: string): Promise<Lesson> {
    const a = await fetchJSON<{
      id: string;
      title: string;
      mode: "assessment" | "adaptive";
      targetText: string;
      focusKeys: string[];
    }>("/v2/activities/" + encodeURIComponent(id));
    if (
      a.id !== id ||
      !["assessment", "adaptive"].includes(a.mode) ||
      !a.targetText?.trim() ||
      a.targetText.length > 35 ||
      !strings(a.focusKeys)
    )
      throw new Error("Invalid activity");
    return {
      ...a,
      activity: a.mode,
      description: "",
      instructions: "",
      phase: "words",
      difficulty: 1,
      unit: 0,
      lessonNumber: 0,
    };
  },
  async sampleDashboard() {
    return parseDashboard(await fetchJSON<Dashboard>("/demo/dashboard"));
  },
  async dashboard(userId: string) {
    return parseDashboard(
      await fetchJSON<Dashboard>("/v2/me/dashboard", {
        headers: await authHeaders(userId),
      }),
    );
  },
  async getLessons(): Promise<Lesson[]> {
    const rows = await fetchJSON<DBLesson[]>("/lessons");
    return rows.map(mapLesson);
  },

  async getProgress(userId: string) {
    const progress = await fetchJSON<Progress>(
      `/user/progress/${encodeURIComponent(userId)}`,
      {
        headers: await authHeaders(userId),
      },
    );
    if (
      !strings(progress.completed_lessons) ||
      !Number.isFinite(progress.average_wpm) ||
      !Number.isFinite(progress.average_accuracy)
    )
      throw new Error("Invalid progress");
    return progress;
  },

  async submitAttempt(
    userId: string,
    data: {
      lesson_id: string;
      start_time: number;
      end_time: number;
      total_keystrokes: number;
      error_count: number;
      client_submission_id?: string;
      mode?: string;
    },
  ) {
    const result = await fetchJSON<{
      status: string;
      data: { verified: boolean; client_submission_id?: string };
    }>(
      data.mode === "assessment" || data.mode === "adaptive"
        ? "/v2/activities"
        : data.client_submission_id
          ? "/v2/attempts"
          : "/attempts",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await authHeaders(userId)),
        },
        body: JSON.stringify(data),
      },
    );
    if (
      result.status !== "success" ||
      (data.client_submission_id &&
        result.data?.client_submission_id !== data.client_submission_id) ||
      typeof result.data?.verified !== "boolean"
    ) {
      throw new Error("Invalid save confirmation");
    }
    return result;
  },
};
