import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { placement } from "@/utils/typing/placement";
import type { Run } from "@/utils/typing/practice";

export function Placement({ run, help }: { run: Run; help: boolean }) {
  const [pick, setPick] = useState<ReturnType<typeof placement> | null>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    api.getLessons().then(
      (rows) => {
        if (active) setPick(placement(run, help, rows) ?? null);
      },
      () => {
        if (active) setError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [run, help]);
  return (
    <div className="profile-progress">
      <h3>Suggested starting point</h3>
      {error ? (
        <p role="alert">Couldn’t load a suggestion. Choose a lesson below.</p>
      ) : pick === undefined ? (
        <p role="status">Checking lessons…</p>
      ) : pick === null ? (
        <p>
          We need more independent keystrokes to suggest a unit. Choose any
          lesson or try again.
        </p>
      ) : (
        <>
          <p>
            {pick.reason} This is an estimate from one passage. You can start
            anywhere.
          </p>
          <Link
            className="plain-button underline"
            href={{ pathname: "/practice", query: { lesson: pick.lesson.id } }}
          >
            Unit {pick.lesson.unit} · {pick.lesson.title}
          </Link>
        </>
      )}
    </div>
  );
}
