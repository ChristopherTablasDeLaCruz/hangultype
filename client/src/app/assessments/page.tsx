"use client";
import { Icon } from "@/components/Icon";
import { Loading } from "@/components/Loading";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { AccountPanel } from "@/components/AccountPanel";
import { useAuth } from "@/context/AuthContext";
import { reliableSaves } from "@/lib/submissions";

export default function Assessments() {
  const [list, setList] = useState<Awaited<
    ReturnType<typeof api.assessments>
  > | null>();
  const { user, loading } = useAuth();
  useEffect(() => {
    api.assessments().then(setList, () => setList(null));
  }, []);
  return (
    <AccountPanel>
      <p className="lesson-label">Korean 2-Set</p>
      <h1 className="botanical-title">Timed assessments</h1>
      <p>
        Try a passage for a suggested starting unit. Timing starts when you type
        and stops when you confirm the last character.
      </p>
      {!loading &&
        (user && reliableSaves ? (
          <Link className="plain-button" href="/profile#records">
            My records <Icon name="arrow" />
          </Link>
        ) : (
          <p className="note">
            Practice only · You’ll see your score without saving it.
          </p>
        ))}
      {list === undefined ? (
        <Loading label="Loading passages…" />
      ) : !list?.length ? (
        <p role="alert">
          Passages unavailable.{" "}
          <button
            className="plain-button"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
          <Link className="plain-button" href="/lessons">
            Try a lesson instead
          </Link>
        </p>
      ) : (
        <div className="grid gap-3">
          {list.map((p) => (
            <Link
              className="passage-link"
              key={p.id}
              href={{ pathname: "/practice", query: { activity: p.id } }}
            >
              <span>
                <strong>{p.title}</strong>
                <small>{p.length} strokes</small>
              </span>
              <Icon name="arrow" />
            </Link>
          ))}
        </div>
      )}
      <details className="score-help">
        <summary>How scoring works</summary>
        <p>
          Five required keystrokes count as one word. Fix mistakes with
          Backspace. Corrections take time without adding words.
        </p>
        <p>
          Each passage has its own personal record. To qualify, type without
          help for at least 10 seconds with at least 90% accuracy. Records
          require a signed-in account with saving enabled.
        </p>
      </details>
    </AccountPanel>
  );
}
