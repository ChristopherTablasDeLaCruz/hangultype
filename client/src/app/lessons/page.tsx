"use client";

import { useState, useEffect } from "react";
import { Garden, GardenHeader } from "@/components/Garden";
import { Warmups } from "@/components/Warmups";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lesson } from "@/types/lesson";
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
  const completedIds = new Set(result?.completed);
  const completedCount = lessons.filter((lesson) =>
    completedIds.has(lesson.id),
  ).length;
  const unfinished = lessons.find((lesson) => !completedIds.has(lesson.id));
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
                {unfinished && (
                  <p>
                    <Link
                      className="plain-button"
                      href={{
                        pathname: "/practice",
                        query: { lesson: unfinished.id },
                      }}
                    >
                      Continue · {unfinished.title} →
                    </Link>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
        <Warmups />
        <div className="curriculum">
          {phases.map(([phase, title, hint]) => {
            const group = lessons.filter((l) => l.phase === phase);
            if (!group.length) return null;
            return (
              <section key={phase} data-phase={phase}>
                <div className="phase-heading">
                  <h2>{title}</h2>
                  <p>{hint}</p>
                </div>
                <div className="lesson-grid">
                  {group.map((lesson) => (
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
                          Lesson {lesson.id} · Level {lesson.difficulty} of 5
                          {completedIds.has(lesson.id) && (
                            <span> ✓ Complete</span>
                          )}
                        </p>
                        <h3>{lesson.title}</h3>
                        {lesson.description && <p>{lesson.description}</p>}
                      </div>
                      <Icon name="arrow" />
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
