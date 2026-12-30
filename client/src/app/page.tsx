"use client";

import Link from "next/link";
import { Garden, GardenHeader } from "@/components/Garden";
import { Icon } from "@/components/Icon";
import { Warmups } from "@/components/Warmups";
import { useAuth } from "@/context/AuthContext";

export default function Home() {
  const { user, loading } = useAuth();
  return (
    <div className="garden-page">
      <GardenHeader>
        {!loading && (
          <Link href={user ? "/profile" : "/login"} className="btn light">
            <Icon name="user" />
            {user ? "My stats" : "Sign in"}
          </Link>
        )}
      </GardenHeader>
      <main id="main" tabIndex={-1}>
        <section className="hero">
          <Garden />
          <div className="welcome">
            <h1>
              Learn to type
              <br />
              in <span>Korean!</span>
            </h1>
            <p>
              Grow your Hangul skills with short,
              <br /> playful typing lessons.
            </p>
            <Link className="btn start" href="/practice">
              Start typing <Icon name="arrow" />
            </Link>
            {!user && !loading && <small>No account needed</small>}
          </div>
        </section>
        <Warmups />
      </main>
    </div>
  );
}
