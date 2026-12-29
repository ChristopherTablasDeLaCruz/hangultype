"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AccountPanel } from "@/components/AccountPanel";
import { ProfileSummary, type LessonStats } from "@/components/ProfileSummary";
import Link from "next/link";

export default function ProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [profile, setProfile] = useState<{
    id: string;
    stats?: LessonStats;
  }>();
  const router = useRouter();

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
          stats: {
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
        <p role="status">Loading profile…</p>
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
        <ProfileSummary
          name={user?.email?.split("@")[0]}
          stats={profile.stats}
        />
      )}
    </AccountPanel>
  );
}
