"use client";
import { GardenAwards } from "./GardenAwards";
import { DailyReview } from "./DailyReview";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Lesson } from "@/types/lesson";
import { keyName } from "@/utils/korean/keys";
import {
  recentResults,
  priority,
  practiceFor,
  type Dashboard,
} from "@/lib/dashboard";

const rows = [
  "ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ",
  "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ",
  "ㅋㅌㅊㅍㅠㅜㅡ",
  "ㅃㅉㄸㄲㅆㅒㅖ",
];
const names = {
  learning: "Learning",
  proficient: "Proficient",
  mastered: "Mastered",
  unknown: "No data",
};
const label = (key: string) => (key === " " ? "Space" : key);

export function SkillDashboard({
  data,
  lessons,
}: {
  data: Dashboard;
  lessons: Lesson[];
}) {
  // The dashboard arrives after navigation, so the browser may miss its anchor.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (
      (id === "records" || id === "daily") &&
      document.activeElement === document.body
    ) {
      document.getElementById(id)?.focus();
    }
  }, []);
  const [picked, pick] = useState<string>();
  const [metric, setMetric] = useState<"accuracy" | "wpm">("accuracy");
  const [help, setHelp] = useState("all");
  const [lessonFilter, setLessonFilter] = useState("");
  const recent = recentResults(data.recent, help, lessonFilter);
  const first = priority(data);
  const active = picked ?? first ?? "ㅏ";
  const skill = data.skills[active];
  const lesson = practiceFor(active, lessons);
  const keys = Object.keys(data.skills);
  const other = keys.filter((k) => !rows.join("").includes(k));
  const solo = skill?.independent;
  const max =
    metric === "accuracy" ? 100 : Math.max(1, ...recent.map((r) => r.wpm));
  const unit = metric === "accuracy" ? "%" : " WPM";
  function tile(key: string) {
    const current = data.skills[key];
    const level = current?.level ?? "unknown";
    return (
      <button
        key={key}
        type="button"
        data-level={level}
        aria-pressed={key === active}
        aria-label={[
          label(key),
          keyName(key),
          names[level],
          current ? current.overall.accuracy + "%" : "",
        ].join(" ")}
        onClick={() => pick(key)}
      >
        <b lang="ko">{key === " " ? "␣" : key}</b>
        <small>{current ? current.overall.accuracy + "%" : "—"}</small>
      </button>
    );
  }
  return (
    <section className="skills" aria-label="Key progress">
      <DailyReview plan={data.review} last={data.lastReview} />
      <GardenAwards data={data} />
      <h2 id="records" tabIndex={-1}>
        Personal records
      </h2>
      {data.records?.length ? (
        data.records.map((r) => (
          <p key={r.id}>
            <Link
              className="underline"
              href={{ pathname: "/practice", query: { activity: r.id } }}
            >
              {r.title}
            </Link>{" "}
            · {r.wpm} corrected WPM · {r.accuracy}% · {r.day}
          </p>
        ))
      ) : (
        <p>No qualifying passage yet.</p>
      )}
      <Link href="/assessments" className="plain-button">
        Timed assessments →
      </Link>
      <h2 className="mt-4">Key progress</h2>
      <p>
        {keys.filter((k) => data.skills[k].level === "mastered").length}{" "}
        mastered · {keys.length} observed · {data.attempts} verified{" "}
        {data.attempts === 1 ? "lesson attempt" : "lesson attempts"}
      </p>
      {!first && (
        <p>
          No key evidence yet. Complete a lesson with key tracking enabled to
          start.
        </p>
      )}
      <div className="key-map">
        {rows.map((row, i) => (
          <div key={row}>
            {i === 3 && <span>Shift</span>}
            {Array.from(row, tile)}
          </div>
        ))}
        {other.length > 0 && <div>{other.map(tile)}</div>}
      </div>
      <div className="key-legend">
        {Object.entries(names).map(([level, text]) => (
          <span key={level} data-level={level}>
            {text}
          </span>
        ))}
      </div>
      <div className="key-detail" aria-live="polite">
        <h3>
          <span lang="ko">{label(active)}</span> · {keyName(active)} ·{" "}
          {names[skill?.level ?? "unknown"]}
        </h3>
        {skill ? (
          <>
            <p>
              {skill.overall.correct} of {skill.overall.observations} correct
              across {skill.overall.attempts}{" "}
              {skill.overall.attempts === 1 ? "attempt" : "attempts"}.
              {skill.best !== skill.level &&
                " Best level: " + names[skill.best] + "."}
            </p>
            <p>
              Without hints ·{" "}
              {solo.observations
                ? solo.accuracy +
                  "% from " +
                  solo.observations +
                  " strokes across " +
                  solo.attempts +
                  " attempts on " +
                  solo.days +
                  " UTC day" +
                  (solo.days === 1 ? "" : "s")
                : "No evidence yet"}
            </p>
            <p>
              {skill.level === "mastered"
                ? "Keep this key fresh in longer words."
                : skill.overall.observations < 20 || skill.overall.attempts < 2
                  ? "Build up to 20 strokes across at least two attempts."
                  : (skill.overall.accuracy ?? 0) < 90
                    ? "Slow down and aim for 90% accuracy."
                    : "Try a lesson with hints off to build independent accuracy."}
            </p>
          </>
        ) : (
          <p>No observations for this key yet.</p>
        )}
        {lesson && (
          <Link
            className="btn"
            href={{ pathname: "/practice", query: { lesson: lesson.id } }}
          >
            Practice · {lesson.title} →
          </Link>
        )}
      </div>
      <details>
        <summary>How are levels earned?</summary>
        <p>
          We count the last {data.window} saved attempts for each key. We could
          match {data.attributed} of {data.total} strokes to specific keys.
          Ambiguous edits and older scores don’t establish a level.
        </p>
        <p>
          Proficient requires 90% accuracy on 20 or more strokes over at least
          two attempts. Mastered also requires 95% on 20 or more strokes without
          hints across three attempts and two UTC days. Two consecutive weak
          attempts can lower a level. Your best level stays recorded.
        </p>
      </details>
      {data.recent.length > 0 && (
        <section className="trend">
          <h2>Recent practice</h2>
          <p>
            Last {data.recent.length} lesson attempts in save order. Compare the
            same lesson and hint setting.
          </p>
          <div className="flex gap-3 flex-wrap my-3">
            <label>
              Guidance{" "}
              <select
                value={help}
                onChange={(e) => setHelp(e.target.value)}
                className="p-2 rounded-lg border"
              >
                <option value="all">All attempts</option>
                <option value="independent">Independent</option>
                <option value="guided">Guided</option>
              </select>
            </label>
            <label>
              Lesson{" "}
              <select
                value={lessonFilter}
                onChange={(e) => setLessonFilter(e.target.value)}
                className="max-w-full p-2 rounded-lg border"
              >
                <option value="">All lessons</option>
                {[...new Set(data.recent.map((row) => row.lesson))].map(
                  (id) => (
                    <option key={id} value={id}>
                      {lessons.find((l) => l.id === id)?.title ?? id}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          {recent.length === 0 ? (
            <p role="status">No matching attempts in this window.</p>
          ) : (
            <>
              <div className="metric">
                {(["accuracy", "wpm"] as const).map((m) => (
                  <button
                    className="btn light"
                    key={m}
                    aria-pressed={m === metric}
                    onClick={() => setMetric(m)}
                  >
                    {m === "accuracy" ? "Accuracy" : "Speed"}
                  </button>
                ))}
              </div>
              <ol>
                {recent.map((r, i) => (
                  <li
                    key={i}
                    title={
                      r.day +
                      " · " +
                      r.lesson +
                      " · " +
                      (r.independent ? "Independent" : "Guided")
                    }
                  >
                    <span className="sr-only">
                      {r.day} · {r.lesson} ·{" "}
                      {r.independent ? "Independent" : "Guided"}
                    </span>
                    <b>
                      {r[metric]}
                      {metric === "accuracy" ? "%" : ""}
                    </b>
                    <div style={{ height: (100 * r[metric]) / max + "px" }} />
                    <small>{i + 1}</small>
                  </li>
                ))}
              </ol>
              <p>
                Latest · {recent.at(-1)?.[metric]}
                {unit}
              </p>
              <details>
                <summary>View practice history</summary>
                {[...recent].reverse().map((r, i) => (
                  <p key={i}>
                    {r.day} ·{" "}
                    {lessons.find((l) => l.id === r.lesson)?.title ?? r.lesson}{" "}
                    · {r.independent ? "Independent" : "Guided"} · {r.accuracy}%
                    · {r.wpm} WPM
                  </p>
                ))}
              </details>
            </>
          )}
        </section>
      )}
    </section>
  );
}
