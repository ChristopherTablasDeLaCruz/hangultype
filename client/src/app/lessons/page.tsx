"use client";

import { useState, useEffect } from "react";
import { Garden, GardenHeader } from "@/components/Garden";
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

  const result = progress?.id === userId ? progress : undefined;
  const {
    done: completedIds,
    units,
    recommendation,
    action,
  } = learningPath(lessons, result?.completed);
  const completedCount = lessons.filter((lesson) =>
    completedIds.has(lesson.id),
  ).length;

  const phases = [
    ["foundation", "Letters", "Find vowels and consonants."],
    ["syllables", "Syllables", "Put letters together."],
    ["words", "Words", "Try a whole word."],
    ["sentences", "Sentences", "Practice spaces and punctuation."],
    ["advanced", "Stories", "Take longer passages one line at a time."],
  ];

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
      <main className="pb-12">
        <div className="hero catalog-hero">
          <Garden />
          <div className="lesson-banner">
            <h1>
              Pick a <span>lesson</span>
            </h1>
            {signOutFailed && (
              <p role="alert">Sign out failed. Please try again.</p>
            )}
            {authLoading || isLoading ? (
              <p role="status">Loading lessons…</p>
            ) : error ? (
              <>
                <p role="alert">{error} You can still try a warm-up.</p>
                <button
                  onClick={() => window.location.reload()}
                  className="btn light"
                >
                  Retry
                </button>
              </>
            ) : !user ? (
              <p>
                Guest practice ·{" "}
                <Link className="underline" href="/login">
                  Sign in to track overall progress
                </Link>
                {process.env.NEXT_PUBLIC_GUEST_PREVIEW === "true" && (
                  <>
                    {" "}
                    ·{" "}
                    <Link className="underline" href="/profile/demo">
                      Explore sample stats
                    </Link>
                  </>
                )}
              </p>
            ) : !result?.completed ? (
              <p role="status">
                {result
                  ? "Couldn’t load progress. You can still practice."
                  : "Loading progress…"}
              </p>
            ) : (
              <div>
                <p>
                  <strong>
                    Overall progress ·{" "}
                    {Math.round((100 * completedCount) / lessons.length)}%
                  </strong>
                  <br />
                  {completedCount} of {lessons.length} lessons complete
                </p>
                <progress
                  aria-label="Lessons complete"
                  max={lessons.length}
                  value={completedCount}
                />
              </div>
            )}
          </div>
        </div>
        {recommendation && !authLoading && (!user || result) && (
          <div className="path-next">
            <Link
              className="btn"
              href={{
                pathname: "/practice",
                query: { lesson: recommendation.id },
              }}
            >
              {action} · {recommendation.title} <Icon name="arrow" />
            </Link>
            <p className="note">
              {action === "Revisit"
                ? "All lessons complete. Try again with fewer hints."
                : action === "Continue"
                  ? "Your first unfinished lesson"
                  : "Begin here or choose any unit below."}
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-3 mb-6">
          {user && reliableSaves && (
            <Link className="btn" href="/profile#daily">
              Daily review →
            </Link>
          )}
          <Link className="btn light" href="/assessments">
            Timed assessments →
          </Link>
        </div>
        <Warmups />
        <div className="curriculum">
          {phases.map(([phase, title, hint]) => {
            const group = units.filter((l) => l.phase === phase);
            if (!group.length) return null;
            return (
              <section key={phase} data-phase={phase}>
                <div className="phase-heading">
                  <h2>{title}</h2>
                  <p>{hint}</p>
                </div>
                {group.map(({ number, title: unitTitle, items, count }) => (
                  <details
                    className="unit"
                    key={number}
                    open={items.includes(recommendation)}
                  >
                    <summary>
                      Unit {number}
                      {unitTitle && ` · ${unitTitle}`}
                      <span>
                        {count === undefined
                          ? items.length + " lessons"
                          : count + " / " + items.length + " complete"}
                      </span>
                    </summary>
                    <div className="lesson-grid">
                      {items.map((lesson) => (
                        <Link
                          key={lesson.id}
                          className="lesson-card"
                          href={{
                            pathname: "/practice",
                            query: { lesson: lesson.id },
                          }}
                        >
                          <span className="sample" lang="ko" aria-hidden="true">
                            {Array.from(lesson.targetText)[0]}
                          </span>
                          <div>
                            <p className="lesson-number">
                              Lesson {lesson.lessonNumber} · Level{" "}
                              {lesson.difficulty} of 5
                              {completedIds.has(lesson.id) && (
                                <span> ✓ Complete</span>
                              )}
                            </p>
                            <h3>{lesson.title}</h3>
                            {lesson.description && <p>{lesson.description}</p>}
                            {lesson.focusKeys.length > 0 && (
                              <p>
                                Focus ·{" "}
                                <span lang="ko">
                                  {lesson.focusKeys
                                    .map((k) => (k === " " ? "␣" : k))
                                    .join(" ")}
                                </span>
                              </p>
                            )}
                          </div>
                          <Icon name="arrow" />
                        </Link>
                      ))}
                    </div>
                  </details>
                ))}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
