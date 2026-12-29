"use client";

import { AccountPanel } from "@/components/AccountPanel";
import { Icon } from "@/components/Icon";
import { createClient } from "@/utils/supabase/client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [message, setMessage] = useState("");

  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("message")) {
      setMessage("Authentication failed. Please try again.");
    }
  }, []);

  const handleSignIn = async () => {
    if (!email || !password) {
      setMessage("⚠️ Please enter both email and password");
      return;
    }

    setLoading(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setMessage(`❌ ${error.message}`);
    } else {
      setMessage("✅ Success! Redirecting...");
      router.push("/lessons");
      router.refresh();
    }
  };

  const handleSignUp = async () => {
    if (!email || !password) {
      setMessage("⚠️ Please enter both email and password to create account");
      return;
    }

    if (password.length < 6) {
      setMessage("⚠️ Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    setMessage("");

    const redirectTo = `${window.location.origin}/auth/callback`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          username: email.split("@")[0],
        },
      },
    });
    if (error) {
      setMessage(
        `❌ ${error.message}\n\n💡 You can still use the app as a guest!`,
      );
    } else {
      setMessage("✅ Account created! Check your email for confirmation.");
    }
  };

  const handleSubmit = async () => {
    try {
      await (mode === "signin" ? handleSignIn() : handleSignUp());
    } catch {
      setMessage(
        "Couldn’t reach the authentication service. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGuestMode = () => {
    router.push("/lessons");
  };

  const signingIn = mode === "signin";
  return (
    <AccountPanel>
      <h1 className="botanical-title">
        {signingIn ? "Welcome back!" : "Create an account"}
      </h1>
      <p className="note">
        {signingIn
          ? "Sign in to keep growing your garden."
          : "Ask a grown-up to help you save your lessons."}
      </p>
      <div className="account-modes" role="group" aria-label="Account options">
        {(["signin", "signup"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => {
              setMode(option);
              setMessage("");
            }}
          >
            {option === "signin" ? "Sign in" : "Sign up"}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="account-message">
          {message}
        </p>
      )}
      <form
        className="account-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!loading) handleSubmit();
        }}
      >
        <label>
          Email
          <span className="account-field">
            <Icon name="mail" />
            <input
              className="field"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </span>
        </label>
        <label>
          Password
          <span className="account-field">
            <Icon name="lock" />
            <input
              className="field"
              autoComplete={signingIn ? "current-password" : "new-password"}
              type="password"
              value={password}
              aria-describedby={signingIn ? undefined : "password-hint"}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </span>
        </label>
        {!signingIn && (
          <p id="password-hint" className="note">
            Use at least 6 characters.
          </p>
        )}
        <button type="submit" disabled={loading} className="btn w-full">
          {loading ? "Please wait…" : signingIn ? "Sign in" : "Create account"}
          {!loading && <Icon name="arrow" />}
        </button>
      </form>
      <button onClick={handleGuestMode} className="plain-button">
        Practice as a guest without saving <Icon name="arrow" />
      </button>
    </AccountPanel>
  );
}
