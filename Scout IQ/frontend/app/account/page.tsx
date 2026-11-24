"use client";
import { UsagePreferences } from "../../components/usage-preferences";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth, useAuth } from "../../components/auth";
import { api } from "../../lib/api";

function AccountForms() {
  const auth = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState(auth.user?.username || "");
  const [email, setEmail] = useState(auth.user?.email || "");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function updateProfile(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      await api("/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email }),
      });
      await auth.refreshUser();
      setSaved(true);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setPending(false);
    }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    if (password !== confirmation) {
      setError("The new passwords do not match.");
      return;
    }
    setPending(true);
    try {
      await api("/users/me/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: current,
          new_password: password,
        }),
      });
      setCurrent("");
      setPassword("");
      setConfirmation("");
      auth.invalidate();
      router.replace("/login?changed=1");
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR SCOUTING IDENTITY</p>
          <h1>My account</h1>
          <p className="lead">
            Manage your details and keep your scouting work secure.
          </p>
        </div>
        <span className="role-badge">
          {auth.user?.role === "admin" ? "Administrator" : "Viewer"}
        </span>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="success-message" role="status">
          Your profile has been updated.
        </p>
      )}
      <div className="methodology-grid">
        <section className="panel">
          <h2>Profile details</h2>
          <form onSubmit={updateProfile}>
            <label>
              Username
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                minLength={3}
                maxLength={50}
                autoComplete="username"
                required
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={255}
                autoComplete="email"
                required
              />
            </label>
            <button className="button" disabled={pending}>
              Save profile
            </button>
          </form>
        </section>
        <section className="panel">
          <h2>Change password</h2>
          <p className="field-help">
            All existing sessions will end after your password changes.
          </p>
          <form onSubmit={changePassword}>
            <label>
              Current password
              <input
                type="password"
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <label>
              New password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <button className="button" disabled={pending}>
              Change password
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
export default function Account() {
  return (
    <RequireAuth>
      <AccountForms />
      <UsagePreferences />
    </RequireAuth>
  );
}
