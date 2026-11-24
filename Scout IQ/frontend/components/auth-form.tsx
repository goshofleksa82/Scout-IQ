"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { api, safeReturnPath } from "../lib/api";
import type { User } from "../lib/api";
import { useAuth } from "./auth";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const auth = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const next =
    !search.get("next") && mode === "register"
      ? "/onboarding"
      : safeReturnPath(search.get("next"));
  const register = mode === "register";
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  useEffect(() => {
    if (auth.user) router.replace(next);
  }, [auth.user, next, router]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    let registered = false;
    try {
      if (!/^[A-Za-z0-9_]{3,50}$/.test(username.trim()))
        throw new Error(
          "Use 3–50 letters, numbers or underscores for your username.",
        );
      if (register) {
        await api<User>("/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: username.trim(), email, password }),
        });
        registered = true;
      }
      await auth.signIn(username.trim(), password);
      setPassword("");
      router.replace(next);
    } catch (problem) {
      if (registered) {
        setCreated(true);
        setPassword("");
      } else
        setError(
          problem instanceof Error
            ? problem.message
            : "Unable to complete this request.",
        );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <span className="eyebrow">YOUR NEXT DISCOVERY STARTS HERE</span>
        <h1>
          Better evidence.
          <br />
          <span>Your perspective.</span>
        </h1>
        <p>
          A personal workspace for player discovery, transparent comparisons and
          your scouting observations.
        </p>
        <div className="auth-principles">
          <span>
            <ShieldCheck size={17} />
            Private scouting work
          </span>
          <span>
            <ShieldCheck size={17} />
            Transparent analytics
          </span>
          <span>
            <ShieldCheck size={17} />
            Context at every step
          </span>
        </div>
      </section>
      <section className="auth-card">
        <p className="eyebrow">WELCOME TO SCOUTIQ</p>
        <h2>
          {register ? "Create your scouting account." : "Back to the game."}
        </h2>
        <p className="muted">
          {register
            ? "Start exploring the evidence behind your next discovery."
            : "Sign in to continue your scouting work."}
        </p>
        {search.get("changed") === "1" && (
          <div className="success-message" role="status">
            Password updated. Sign in with your new password.
          </div>
        )}
        {created ? (
          <div className="success-message" role="status">
            <h3>Your account is ready.</h3>
            <p>
              Automatic sign-in could not be completed. Sign in to continue.
            </p>
            <Link href="/login" className="button">
              Go to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              Username
              <input
                name="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
                minLength={3}
                maxLength={50}
                placeholder="Your scouting username"
              />
            </label>
            {register && (
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  maxLength={255}
                  placeholder="you@example.com"
                />
              </label>
            )}
            <label>
              Password
              <div className="password-field">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={register ? 12 : 1}
                  maxLength={128}
                  placeholder={
                    register ? "At least 12 characters" : "Your password"
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            {register && (
              <p className="field-help">
                12–128 characters. Your account can explore public data and
                manage its own private scouting work.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="button auth-submit"
              type="submit"
              disabled={pending || auth.loading}
            >
              {pending
                ? "Please wait…"
                : register
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight size={16} />
            </button>
          </form>
        )}
        <p className="auth-switch">
          {register ? "Already scouting with us?" : "New to ScoutIQ?"}{" "}
          <Link href={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
