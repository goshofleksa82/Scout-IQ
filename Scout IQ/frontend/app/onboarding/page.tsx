"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bookmark, Check, FilePenLine, Search } from "lucide-react";
import { RequireAuth } from "../../components/auth";
import { useResource } from "../../components/use-resource";
import { ErrorState, Loading } from "../../components/ui";
import { api } from "../../lib/api";
import { recordFeature, type Preferences } from "../../lib/product";
function Setup() {
  const router = useRouter(),
    prefs = useResource<Preferences>("/product/preferences"),
    [optIn, setOptIn] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (prefs.data) setOptIn(prefs.data.analytics_opt_in);
  }, [prefs.data]);
  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/product/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analytics_opt_in: optIn,
          onboarding_completed: true,
        }),
      });
      await recordFeature("onboarding_completed");
      router.push("/players");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">WELCOME TO YOUR SCOUTING DESK</p>
          <h1>Start with the right context.</h1>
          <p className="lead">
            A short guide to your first useful ScoutIQ workflow.
          </p>
        </div>
      </div>
      <div className="onboarding-steps">
        {[
          {
            icon: Search,
            title: "Explore a clear scouting brief",
            text: "Search for a position and age range, then open a player. Reported totals and match-derived season evidence are shown separately.",
            href: "/players",
            label: "Explore players",
          },
          {
            icon: Bookmark,
            title: "Keep a focused shortlist",
            text: "Create a private watchlist for your brief. Add players from their profiles and compare compatible season samples.",
            href: "/watchlists",
            label: "Create a watchlist",
          },
          {
            icon: FilePenLine,
            title: "Add your own observations",
            text: "Record technical, tactical, physical and mental observations. Describe the match or video context; each save retains a report revision.",
            href: "/reports/new",
            label: "Write a report",
          },
        ].map((s, i) => (
          <section className="panel onboarding-step" key={s.title}>
            <span className="onboarding-number">{i + 1}</span>
            <div>
              <s.icon size={21} />
              <h2>{s.title}</h2>
              <p>{s.text}</p>
              <Link className="text-link" href={s.href}>
                {s.label}
                <ArrowRight size={14} />
              </Link>
            </div>
          </section>
        ))}
      </div>
      <aside className="context-note">
        <span className="note-icon">i</span>
        <div>
          <strong>Know what you are evaluating.</strong>
          <p>
            Scores are uncalibrated statistical decision support. Missing values
            are not zero. The historical demonstration dataset has its own
            period, definitions and attribution.
          </p>
          <Link className="text-link" href="/data-notes">
            Read the data notes →
          </Link>
        </div>
      </aside>
      <section className="panel onboarding-preferences">
        <h2>Help improve the beta</h2>
        {prefs.loading ? (
          <Loading />
        ) : prefs.error ? (
          <ErrorState message={prefs.error} retry={prefs.reload} />
        ) : (
          <>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={optIn}
                onChange={(e) => setOptIn(e.target.checked)}
              />
              <span>
                Share basic feature usage for beta improvement
                <small>
                  Optional and off by default. Approved feature names and times
                  only, linked to your account. No search text, player
                  selections or report content. Change this preference in your
                  account; opting out deletes your feature events.
                </small>
              </span>
            </label>
            <p className="field-help">
              <Link href="/privacy">Privacy overview</Link> ·{" "}
              <Link href="/beta-terms">Beta use</Link>
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="button" onClick={finish} disabled={busy}>
              <Check size={15} />
              {busy ? "Saving…" : "Finish setup & explore"}
            </button>
          </>
        )}
      </section>
    </>
  );
}
export default function Onboarding() {
  return (
    <RequireAuth>
      <Setup />
    </RequireAuth>
  );
}
