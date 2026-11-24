"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useResource } from "./use-resource";
import { ErrorState, Loading } from "./ui";
import { api } from "../lib/api";
import type { Preferences } from "../lib/product";
export function UsagePreferences() {
  const prefs = useResource<Preferences>("/product/preferences"),
    [enabled, setEnabled] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (prefs.data) setEnabled(prefs.data.analytics_opt_in);
  }, [prefs.data]);
  return (
    <section className="panel usage-preferences">
      <h2>Beta preferences</h2>
      {prefs.loading ? (
        <Loading />
      ) : prefs.error ? (
        <ErrorState message={prefs.error} retry={prefs.reload} />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            setNotice("");
            try {
              await api("/product/preferences", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ analytics_opt_in: enabled }),
              });
              setNotice(
                enabled
                  ? "Basic feature usage is enabled."
                  : "Feature usage is off. Your previous feature events were deleted.",
              );
              prefs.reload();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <span>
              Share basic feature usage
              <small>
                Optional approved feature names and times, linked to your
                account. No search text, player selections or private
                observations. Turning this off deletes your feature events.
              </small>
            </span>
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="success-message" role="status">
              {notice}
            </p>
          )}
          <div className="report-actions">
            <button className="button secondary" disabled={busy}>
              Save usage preference
            </button>
            <Link className="text-link" href="/onboarding">
              Open orientation →
            </Link>
            <Link className="text-link" href="/privacy">
              Privacy overview →
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}
