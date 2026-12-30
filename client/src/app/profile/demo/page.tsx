"use client";
import { Loading } from "@/components/Loading";
import { useEffect, useState } from "react";
import { AccountPanel } from "@/components/AccountPanel";
import { SkillDashboard } from "@/components/SkillDashboard";
import { api } from "@/lib/api";
import type { Dashboard } from "@/lib/dashboard";
import type { Lesson } from "@/types/lesson";
import { notFound } from "next/navigation";

export default function Demo() {
  const [sample, setSample] = useState<[Dashboard, Lesson[]] | null>();
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_GUEST_PREVIEW !== "true") return;
    let active = true;
    Promise.all([api.sampleDashboard(), api.getLessons()]).then(
      (result) => {
        if (active) setSample(result);
      },
      () => {
        if (active) setSample(null);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  if (process.env.NEXT_PUBLIC_GUEST_PREVIEW !== "true") return notFound();
  return (
    <AccountPanel>
      <p className="lesson-label">Sample data · Guest preview</p>
      <h1 className="botanical-title">My stats</h1>
      <p>
        Explore a sample learner’s progress. Select a key to see its accuracy
        and try a matching lesson.
      </p>
      {sample ? (
        <SkillDashboard data={sample[0]} lessons={sample[1]} />
      ) : sample === null ? (
        <p role="alert">Sample unavailable. Check the guest preview server.</p>
      ) : (
        <Loading label="Loading sample…" />
      )}
    </AccountPanel>
  );
}
