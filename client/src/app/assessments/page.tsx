"use client";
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
  const { user } = useAuth();
  useEffect(() => {
    api.assessments().then(setList, () => setList(null));
  }, []);
  return (
    <AccountPanel>
      <p className="lesson-label">Korean 2-Set · Fixed passages</p>
      <h1 className="botanical-title">Timed assessments</h1>
      <p>
        Choose a passage. The clock runs from your first input to the final
        confirmed character. Correct mistakes with Backspace.
      </p>
      <p className="note">
        For a record, type unassisted for at least 10 seconds with 90% accuracy
        or higher. Each passage has its own best score.
      </p>
      {!user || !reliableSaves ? (
        <p className="note">
          Practice only · Your score will appear at the end.
        </p>
      ) : (
        <Link className="plain-button" href="/profile">
          My records →
        </Link>
      )}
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
              className="btn light"
              key={p.id}
              href={{ pathname: "/practice", query: { activity: p.id } }}
            >
              {p.title} · {p.length} strokes →
            </Link>
          ))}
        </div>
      )}
    </AccountPanel>
  );
}
