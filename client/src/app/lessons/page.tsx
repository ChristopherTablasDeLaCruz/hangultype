"use client";

import { useState, useEffect } from "react";
import { Garden, GardenHeader } from "@/components/Garden";
import { guestHistory } from "@/lib/guest";
import { Loading } from "@/components/Loading";
import { Course } from "./Course";
import "./catalog.css";
import { Warmups } from "@/components/Warmups";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lesson } from "@/types/lesson";
import { learningPath } from "@/utils/typing/path";
import { reliableSaves, retryPending } from "@/lib/submissions";
import { api } from "@/lib/api";
import { createClient } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";

export default function LessonsPage() {
  const { user, loading: authLoading } = useAuth();
  const supabase = createClient();
  const router = useRouter();

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [progress, setProgress] = useState<{
    id: string;
    completed?: string[];
  }>();
  const userId = user?.id;
  const [refresh, setRefresh] = useState(0);
  const [signOutFailed, setSignOutFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.getLessons().then(
      (rows) => {
        if (!active) return;
        setLessons(rows);
        if (!rows.length) setError("No lessons are available yet.");
        setIsLoading(false);
      },
      () => {
        if (!active) return;
        setError("Could not load lessons.");
        setIsLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (userId) {
      api.getProgress(userId).then(
        (data) => {
          if (active)
            setProgress({ id: userId, completed: data.completed_lessons });
        },
        () => {
          if (active) setProgress({ id: userId });
        },
      );
    } else {
      setProgress(undefined);
    }
    return () => {
      active = false;
    };
  }, [userId, refresh]);

  useEffect(() => {
    if (!userId || !reliableSaves) return;
    let active = true;
    const retry = () => {
      retryPending(userId).then((saved) => {
        if (active && saved) setRefresh((n) => n + 1);
      });
    };
    retry();
    window.addEventListener("online", retry);
    return () => {
      active = false;
      window.removeEventListener("online", retry);
    };
  }, [userId]);

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSignOutFailed(true);
      return;
    }
    router.push("/login");
    router.refresh();
  };

  const [guestIds, setGuestIds] = useState<string[]>();
  useEffect(() => {
    if (authLoading || userId) return;
    function sync() {
      try {
        setGuestIds(guestHistory()?.map((row) => row.id));
      } catch {
        setGuestIds(undefined);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [userId, authLoading]);
  const result = progress?.id === userId ? progress : undefined;
  const {
    done: completedIds,
    units,
    recommendation,
    action,
  } = learningPath(lessons, userId ? result?.completed : guestIds);
  const completedCount = lessons.filter((lesson) =>
    completedIds.has(lesson.id),
  ).length;

  return (
    <div className="garden-page catalog">
      <GardenHeader catalog>
        {!authLoading &&
          (user ? (
            <>
              <Link href="/profile" className="btn light">
                My stats
              </Link>
              <button onClick={handleSignOut} className="plain-button sign-out">
                Sign out
              </button>
            </>
          ) : (
            <Link href="/login" className="btn light">
              <Icon name="user" /> Sign in
            </Link>
          ))}
      </GardenHeader>
      <main id="main" tabIndex={-1} className="pb-12">
        <div className="hero catalog-hero">
          <Garden />
          <div className="lesson-banner">
            <h1>
              Pick a <span>lesson</span>
            </h1>
            {signOutFailed && (
              <p role="alert">Sign out failed. Please try again.</p>
            )}
            {lessons.length > 0 && (
              <p>
                {units.length} units · {lessons.length} lessons
              </p>
            )}
          </div>
        </div>
        <div className="course-wrap">
          {isLoading || authLoading ? (
            <Loading label="Loading lessons…" />
          ) : error ? (
            <div className="path-next">
              <p role="alert">{error} You can still try a warm-up.</p>
              <button
                onClick={() => window.location.reload()}
                className="btn light"
              >
                Retry
              </button>
            </div>
          ) : user && !result ? (
            <Loading label="Loading progress…" />
          ) : (
            recommendation && (
              <section className="path-next" aria-labelledby="next-title">
                <div>
                  <p className="next-label">
                    {action === "Revisit"
                      ? "All lessons complete"
                      : action === "Continue"
                        ? "Up next"
                        : "Start here"}{" "}
                    · Unit {recommendation.unit}, Lesson{" "}
                    {recommendation.lessonNumber}
                  </p>
                  <h2 id="next-title">{recommendation.title}</h2>
                  {!user ? (
                    <p>
                      {guestIds
                        ? completedCount +
                          " of " +
                          lessons.length +
                          " complete on this browser · "
                        : "Guest practice · "}
                      <Link className="underline" href="/guest">
                        {guestIds
                          ? "My guest progress"
                          : "Save on this browser"}
                      </Link>
                    </p>
                  ) : result?.completed ? (
                    <div className="course-progress">
                      <progress
                        aria-label="Lessons complete"
                        max={lessons.length}
                        value={completedCount}
                      />
                      {completedCount} of {lessons.length} complete
                    </div>
                  ) : (
                    <p role="status">
                      Couldn’t load progress. You can still practice.
                    </p>
                  )}
                </div>
                <Link
                  className="btn"
                  href={{
                    pathname: "/practice",
                    query: { lesson: recommendation.id },
                  }}
                >
                  {action === "Try" ? "Start" : action} lesson{" "}
                  <Icon name="arrow" />
                </Link>
              </section>
            )
          )}
          <div className="course-columns">
            <div>
              {recommendation && (
                <>
                  <a href="#extra" className="plain-button jump-extra">
                    Jump to extra practice ↓
                  </a>
                  <Course
                    units={units}
                    recommendation={recommendation}
                    done={completedIds}
                  />
                </>
              )}
            </div>
            <aside id="extra" aria-label="Extra practice">
              <Warmups />
              <section className="extra-links">
                <h2>More practice</h2>
                {user && reliableSaves && (
                  <Link href="/profile#daily">
                    Daily review <Icon name="arrow" />
                  </Link>
                )}
                <Link href="/write">
                  Stories &amp; free typing <Icon name="arrow" />
                </Link>
                <Link href="/assessments">
                  Timed assessments <Icon name="arrow" />
                </Link>
              </section>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
