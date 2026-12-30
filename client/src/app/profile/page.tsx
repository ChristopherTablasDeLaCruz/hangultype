"use client";
import { DailyGoal } from "@/components/DailyGoal";
import { Loading } from "@/components/Loading";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SkillDashboard } from "@/components/SkillDashboard";
import { reliableSaves } from "@/lib/submissions";
import type { Dashboard } from "@/lib/dashboard";
import type { Lesson } from "@/types/lesson";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AccountPanel } from "@/components/AccountPanel";
import {
  phaseProgress,
  ProfileSummary,
  type LessonStats,
} from "@/components/ProfileSummary";
import Link from "next/link";

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [profile, setProfile] = useState<{
    id: string;
    lessons?: Lesson[];
    stats?: LessonStats;
  }>();
  const router = useRouter();
  const [report, setReport] = useState<{ id: string; data?: Dashboard }>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!reliableSaves || authLoading || !userId) return;
    let active = true;
    api.dashboard(userId).then(
      (data) => {
        if (active) setReport({ id: userId, data });
      },
      () => {
        if (active) setReport({ id: userId });
      },
    );
    return () => {
      active = false;
    };
  }, [userId, authLoading, retry]);

  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      router.replace("/login");
      return;
    }
    let active = true;
    Promise.all([api.getLessons(), api.getProgress(userId)]).then(
      ([lessons, progress]) => {
        if (!active) return;
        const completed = new Set(progress.completed_lessons);
        setProfile({
          id: userId,
          lessons,
          stats: {
            phases: phaseProgress(lessons, completed),
            hasScores: completed.size > 0,
            completedCount: lessons.filter((lesson) => completed.has(lesson.id))
              .length,
            totalLessonCount: lessons.length,
            avgWpm: Math.round(progress.average_wpm),
            avgAccuracy: Math.round(progress.average_accuracy),
          },
        });
      },
      () => {
        if (active) setProfile({ id: userId });
      },
    );
    return () => {
      active = false;
    };
  }, [userId, authLoading, router]);

  return (
    <AccountPanel>
      {authLoading || !userId || profile?.id !== userId ? (
        <Loading label="Loading profile…" />
      ) : !profile.stats ? (
        <>
          <h1 className="botanical-title">My stats</h1>
          <p role="alert" className="account-message">
            Couldn’t load your stats.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => window.location.reload()}>
              Retry
            </button>
            <Link className="plain-button" href="/lessons">
              Back to lessons
            </Link>
          </div>
        </>
      ) : (
        <>
          <ProfileSummary
            name={user?.email?.split("@")[0]}
            stats={profile.stats}
          />
          {reliableSaves &&
            (report?.id !== userId ? (
              <Loading label="Loading key progress…" />
            ) : report.data ? (
              <>
                {report.data.daily && (
                  <DailyGoal
                    key={userId}
                    storageKey={"hangultype.goal.v1." + userId}
                    {...report.data.daily}
                  />
                )}
                <SkillDashboard
                  data={report.data}
                  lessons={profile.lessons ?? []}
                />
              </>
            ) : (
              <div role="alert">
                Key progress is unavailable.{" "}
                <button
                  className="plain-button"
                  onClick={() => {
                    setReport(undefined);
                    setRetry((n) => n + 1);
                  }}
                >
                  Retry key progress
                </button>
              </div>
            ))}
        </>
      )}
    </AccountPanel>
  );
}
