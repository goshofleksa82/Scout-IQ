"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResource } from "./use-resource";
import { ErrorState, Loading } from "./ui";
import { api, queryString, type PlayerPage, type Player } from "../lib/api";
import {
  emptyReport,
  reportSections,
  reportValues,
  recommendationLabels,
  type Report,
  type ReportValues,
} from "../lib/workflows";
import { recordFeature } from "../lib/product";
export function ReportEditor({
  report,
  initialPlayer,
  initialProspect,
  onCancel,
}: {
  report?: Report;
  initialPlayer?: number;
  initialProspect?: number;
  onCancel?: () => void;
}) {
  const router = useRouter(),
    [values, setValues] = useState<ReportValues>(report || emptyReport),
    [playerId, setPlayerId] = useState(report?.player_id || initialPlayer || 0),
    [term, setTerm] = useState(""),
    [search, setSearch] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const prospectId = report?.prospect_id || initialProspect;
  const prospect = useResource<{ name: string; observed_club: string | null }>(prospectId ? `/prospects/${prospectId}` : null);
  const player = useResource<Player>(playerId ? `/players/${playerId}` : null),
    results = useResource<PlayerPage>(
      !report && !prospectId
        ? `/players/search${queryString({ name: search, page_size: 10, sort_by: "name" })}`
        : null,
    );
  const field = (key: keyof ReportValues, value: string) =>
    setValues({
      ...values,
      [key]: key === "observed_on" ? value || null : value,
    });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!playerId && !prospectId) throw new Error("Choose the player you observed.");
      if (!report && prospectId && !prospect.data) throw new Error("This prospect could not be loaded.");
      const body = {
        ...reportValues(values),
        ...(report
          ? { expected_version: report.version }
          : prospectId ? { prospect_id: prospectId } : { player_id: playerId }),
      };
      const saved = await api<Report>(
        report ? `/reports/${report.id}` : "/reports",
        {
          method: report ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      void recordFeature(report ? "report_updated" : "report_created");
      router.push(`/reports/${saved.id}?revision=${saved.version}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="panel report-player-choice">
        <h2>Player & evidence</h2>
        <p className="field-help">
          Record your own observations. Separate what you saw from
          interpretation; include match, video or session context.
        </p>
        {player.loading ? (
          <Loading />
        ) : player.error ? (
          <ErrorState message={player.error} retry={player.reload} />
        ) : player.data ? (
          <p className="selected-report-player">
            Report for{" "}
            <Link href={`/players/${player.data.id}`}>{player.data.name}</Link>{" "}
            · {player.data.club}
          </p>
        ) : null}
        {prospect.loading && <Loading />}
        {prospect.error && <ErrorState message={prospect.error} retry={prospect.reload} />}
        {prospect.data && <p>Private prospect · {prospect.data.name}{prospect.data.observed_club ? ` · ${prospect.data.observed_club}` : ""}</p>}
        {!report && !prospectId && (
          <>
            <form
              className="search-row"
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(term.trim());
              }}
            >
              <label className="sr-only" htmlFor="report-player-search">
                Find report player
              </label>
              <input
                id="report-player-search"
                maxLength={100}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Find the player you observed…"
              />
              <button className="button secondary">Find player</button>
            </form>
            <p><Link href="/prospects">Choose or add a private prospect</Link></p>
            <div className="report-player-options">
              {results.data?.players.map((p) => (
                <button
                  className={playerId === p.id ? "selected" : ""}
                  key={p.id}
                  onClick={() => setPlayerId(p.id)}
                  aria-pressed={playerId === p.id}
                >
                  {p.name}
                  <small>
                    {p.position} · {p.club}
                  </small>
                </button>
              ))}
            </div>
            {results.error && (
              <ErrorState message={results.error} retry={results.reload} />
            )}
          </>
        )}
      </div>
      <form className="panel report-editor" onSubmit={save}>
        <h2>{report ? "Edit your report" : "Your scouting observations"}</h2>
        <label>
          Report title
          <input
            required
            maxLength={150}
            value={values.title}
            onChange={(e) => field("title", e.target.value)}
            placeholder="A clear title for this observation"
          />
        </label>
        <div className="weight-grid">
          <label>
            Observation date
            <input
              type="date"
              value={values.observed_on || ""}
              onChange={(e) => field("observed_on", e.target.value)}
            />
          </label>
          <label>
            Recommendation
            <select
              value={values.recommendation}
              onChange={(e) => field("recommendation", e.target.value)}
            >
              {Object.entries(recommendationLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Observation context
          <textarea
            maxLength={1000}
            value={values.context}
            onChange={(e) => field("context", e.target.value)}
            placeholder="Match, opposition, role, video or training context…"
          />
        </label>
        {Object.entries(reportSections).map(([key, label]) => (
          <label key={key}>
            {label}
            <textarea
              maxLength={4000}
              rows={5}
              value={values[key as keyof ReportValues] || ""}
              onChange={(e) => field(key as keyof ReportValues, e.target.value)}
              placeholder="Your observed evidence and interpretation…"
            />
          </label>
        ))}
        <p className="field-help">
          This report is private to your account. Every save retains a revision.
          Avoid unnecessary personal or sensitive information.
        </p>
        {error && (
          <p role="alert" className="form-error">
            {error}
            {report && (
              <>
                <br />
                <Link className="text-link" href={`/reports/${report.id}`}>
                  Open the latest report
                </Link>
              </>
            )}
          </p>
        )}
        <div className="report-actions">
          <button className="button" disabled={busy || !(prospectId ? prospect.data : player.data)}>
            {busy ? "Saving…" : report ? "Save new revision" : "Create report"}
          </button>
          {onCancel ? (
            <button
              type="button"
              className="button secondary"
              onClick={onCancel}
            >
              Cancel
            </button>
          ) : (
            <Link className="button secondary" href="/reports">
              Cancel
            </Link>
          )}
        </div>
      </form>
    </>
  );
}
