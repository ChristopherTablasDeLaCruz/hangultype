"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountPanel } from "@/components/AccountPanel";
import { DailyGoal } from "@/components/DailyGoal";
import { Loading } from "@/components/Loading";
import {
  guestHistory,
  guestGoalKey,
  clearHistory,
  enableHistory,
  type Summary,
} from "@/lib/guest";
import { useAuth } from "@/context/AuthContext";

export default function Guest() {
  const day = new Date().toISOString().slice(0, 10);
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<Summary[] | null>();
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  function read() {
    try {
      setRows(guestHistory());
      setError("");
    } catch {
      setError("Can’t read guest progress. Storage may be blocked or damaged.");
    }
  }
  useEffect(() => {
    if (user || loading) {
      setRows(undefined);
      return;
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [user, loading]);
  function update(clear: boolean) {
    try {
      if (clear) clearHistory();
      else enableHistory();
      read();
      setConfirm(false);
    } catch {
      setError("Couldn’t change storage. Check your browser settings.");
    }
  }
  return (
    <AccountPanel>
      <h1 className="botanical-title">Guest progress</h1>
      {loading ? (
        <Loading label="Checking session…" />
      ) : user ? (
        <Link className="btn" href="/profile">
          Go to My stats
        </Link>
      ) : (
        <>
          <p>
            Save the latest score for each lesson on this browser. Anyone using
            this browser as a guest can see it. You can erase it here.
          </p>
          <p className="note">
            Separate from your account. Typed text, warm-ups and assessments
            aren’t stored.
          </p>
          {error && <p role="alert">{error}</p>}
          {rows === undefined && !error ? (
            <Loading label="Checking storage…" />
          ) : rows === null ? (
            <button className="btn" onClick={() => update(false)}>
              Turn on guest saving
            </button>
          ) : (
            <>
              {rows && (
                <section className="profile-progress">
                  <h2>Saving on this browser</h2>
                  <p role="status">{rows.length} lessons saved</p>
                  {rows.length > 0 && (
                    <details>
                      <summary>Latest lesson scores</summary>
                      {rows.map((r) => (
                        <p key={r.id}>
                          Lesson {r.id} · {r.accuracy}% · {r.wpm} WPM
                          <br />
                          {r.day} UTC
                        </p>
                      ))}
                    </details>
                  )}
                </section>
              )}
              {rows && (
                <DailyGoal
                  storageKey={guestGoalKey}
                  lessons={rows.filter((r) => r.day === day).length}
                  day={day}
                />
              )}
              {confirm ? (
                <div className="actions">
                  <button
                    className="btn light"
                    onClick={() => setConfirm(false)}
                  >
                    Cancel
                  </button>
                  <button className="btn" onClick={() => update(true)}>
                    Erase scores and turn off
                  </button>
                </div>
              ) : (
                <button
                  className="plain-button"
                  onClick={() => setConfirm(true)}
                >
                  Clear guest progress…
                </button>
              )}
            </>
          )}
          <div className="actions">
            <Link href="/lessons" className="btn light">
              Back to lessons
            </Link>
            {process.env.NEXT_PUBLIC_GUEST_PREVIEW === "true" && (
              <Link className="plain-button" href="/profile/demo">
                Explore sample stats
              </Link>
            )}
          </div>
        </>
      )}
    </AccountPanel>
  );
}
