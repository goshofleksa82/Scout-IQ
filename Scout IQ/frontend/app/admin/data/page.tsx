"use client";
import { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, History, Play } from "lucide-react";
import { RequireAuth } from "../../../components/auth";
import { useResource } from "../../../components/use-resource";
import { EmptyState, ErrorState, Loading } from "../../../components/ui";
import { api, queryString } from "../../../lib/api";
import { displayDate } from "../../../lib/analytics";
interface Quality {
  checked_at: string;
  error_count: number;
  warning_count: number;
  checks: {
    code: string;
    label: string;
    severity: string;
    affected: number;
    sample_ids: number[];
    note: string;
  }[];
  note: string;
}
interface QualityRuns {
  runs: { id: number; created_at: string; summary: Quality }[];
  total: number;
  total_pages: number;
}
interface Audit {
  events: {
    id: number;
    actor_id: number | null;
    entity: string;
    action: string;
    record_key: Record<string, number>;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    changed_fields: string[];
    source: string;
    created_at: string;
  }[];
  total: number;
  total_pages: number;
  note: string;
}
function Controls() {
  const [entity, setEntity] = useState(""),
    [record, setRecord] = useState(""),
    [applied, setApplied] = useState({ entity: "", record: "" }),
    [page, setPage] = useState(1),
    [runPage, setRunPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [last, setLast] = useState<Quality | null>(null);
  const quality = useResource<Quality>("/admin/data-quality"),
    runs = useResource<QualityRuns>(`/admin/data-quality/runs?page=${runPage}`),
    audit = useResource<Audit>(
      `/admin/audit${queryString({ entity: applied.entity, record_id: applied.record, page })}`,
    );
  const data = last || quality.data;
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api<Quality>("/admin/data-quality/runs", {
        method: "POST",
      });
      setLast(result);
      runs.reload();
      audit.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Link className="text-link" href="/admin">
        ← Administration
      </Link>
      <div className="page-heading workflow-heading">
        <div>
          <p className="eyebrow">KNOW THE EVIDENCE. TRACE THE CHANGE.</p>
          <h1>Data quality & audit</h1>
          <p className="lead">
            Review data gaps, inconsistent records, and the changes behind your
            evidence base.
          </p>
        </div>
        <button className="button" onClick={run} disabled={busy}>
          <Play size={14} />
          {busy ? "Checking…" : "Run & save checks"}
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {quality.loading ? (
        <Loading label="Checking data quality…" />
      ) : quality.error ? (
        <ErrorState message={quality.error} retry={quality.reload} />
      ) : (
        data && (
          <>
            <div className="snapshot-grid quality-summary">
              <div className="stat-card">
                <span className="eyebrow">ERROR FLAGS</span>
                <strong>{data.error_count}</strong>
                <p>Review inconsistent relationships and totals</p>
              </div>
              <div className="stat-card">
                <span className="eyebrow">EVIDENCE GAPS</span>
                <strong>{data.warning_count}</strong>
                <p>Missing measurements, sources or rights</p>
              </div>
              <div className="stat-card">
                <span className="eyebrow">CHECKED</span>
                <strong className="quality-date">
                  {displayDate(data.checked_at)}
                </strong>
                <p>Counts can overlap across checks</p>
              </div>
            </div>
            <section className="panel">
              <div className="panel-heading">
                <h2>Evidence checks</h2>
                <ClipboardCheck size={18} />
              </div>
              {data.checks.map((row) => (
                <div className="quality-check" key={row.code}>
                  <span
                    className={`quality-status severity-${row.affected ? row.severity : "clear"}`}
                  >
                    {row.affected ? row.severity : "clear"}
                  </span>
                  <div>
                    <strong>{row.label}</strong>
                    <p>{row.note}</p>
                    {row.sample_ids.length > 0 && (
                      <small>
                        Sample record IDs: {row.sample_ids.join(", ")}
                        {row.affected > 20 ? " …" : ""}
                      </small>
                    )}
                  </div>
                  <b>{row.affected}</b>
                </div>
              ))}
              <p className="field-help">{data.note}</p>
            </section>
          </>
        )
      )}
      <section className="panel quality-history">
        <div className="panel-heading">
          <h2>Saved check runs</h2>
          <History size={18} />
        </div>
        {runs.loading ? (
          <Loading />
        ) : runs.error ? (
          <ErrorState message={runs.error} retry={runs.reload} />
        ) : runs.data?.runs.length ? (
          <>
            {runs.data.runs.map((row) => (
              <details className="quality-run" key={row.id}>
                <summary>
                  Run #{row.id} · {displayDate(row.created_at)}
                  <span>
                    {row.summary.error_count} error flags ·{" "}
                    {row.summary.warning_count} evidence gaps
                  </span>
                </summary>
                <div>
                  {row.summary.checks.map((c) => (
                    <p key={c.code}>
                      {c.label}: <strong>{c.affected}</strong>
                    </p>
                  ))}
                </div>
              </details>
            ))}
            {runs.data.total_pages > 1 && (
              <div className="pagination">
                <button
                  className="button secondary"
                  disabled={runPage <= 1}
                  onClick={() => setRunPage(runPage - 1)}
                >
                  Previous runs
                </button>
                <span>
                  {runPage} / {runs.data.total_pages}
                </span>
                <button
                  className="button secondary"
                  disabled={runPage >= runs.data.total_pages}
                  onClick={() => setRunPage(runPage + 1)}
                >
                  Next runs
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="field-help">
            Run and save the checks to start a dated review history.
          </p>
        )}
      </section>
      <section className="panel audit-panel">
        <div className="panel-heading">
          <h2>Audit trail</h2>
          <span className="position-badge">READ ONLY</span>
        </div>
        <p className="field-help">
          Transactional database triggers record creates, updates and deletes,
          including bulk imports. Account contact details, credentials, session
          tokens and private observation text are excluded.
        </p>
        <form
          className="audit-filter"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setApplied({ entity, record });
          }}
        >
          <label>
            Record type
            <select value={entity} onChange={(e) => setEntity(e.target.value)}>
              <option value="">All audited records</option>
              {[
                "players",
                "clubs",
                "competitions",
                "seasons",
                "matches",
                "match_events",
                "player_match_stats",
                "player_club_memberships",
                "import_batches",
                "scoring_models",
                "watchlists",
                "scouting_reports",
                "users",
                "data_quality_runs",
              ].map((e) => (
                <option key={e} value={e}>
                  {e.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Record ID
            <input
              type="number"
              min="1"
              step="1"
              value={record}
              onChange={(e) => setRecord(e.target.value)}
              placeholder="Any ID"
            />
          </label>
          <button className="button secondary">Filter audit trail</button>
        </form>
        {audit.loading ? (
          <Loading />
        ) : audit.error ? (
          <ErrorState message={audit.error} retry={audit.reload} />
        ) : audit.data?.events.length ? (
          <>
            <div className="audit-events">
              {audit.data.events.map((row) => (
                <details key={row.id} className="audit-event">
                  <summary>
                    <span className={`audit-action action-${row.action}`}>
                      {row.action}
                    </span>
                    <span>
                      <strong>{row.entity.replaceAll("_", " ")}</strong>
                      <small>
                        {Object.entries(row.record_key)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" · ")}{" "}
                        ·{" "}
                        {row.actor_id
                          ? `Account #${row.actor_id}`
                          : "System / unattributed"}
                      </small>
                    </span>
                    <time>{displayDate(row.created_at)}</time>
                  </summary>
                  <div>
                    <p>
                      Event #{row.id} · {row.source} · changed fields:{" "}
                      {row.changed_fields.join(", ") ||
                        "private content omitted"}
                    </p>
                    <div className="audit-values">
                      <div>
                        <strong>Before</strong>
                        <pre>{JSON.stringify(row.before, null, 2)}</pre>
                      </div>
                      <div>
                        <strong>After</strong>
                        <pre>{JSON.stringify(row.after, null, 2)}</pre>
                      </div>
                    </div>
                  </div>
                </details>
              ))}
            </div>
            <div className="pagination">
              <button
                className="button secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous events
              </button>
              <span>
                {page} / {audit.data.total_pages} · {audit.data.total} events
              </span>
              <button
                className="button secondary"
                disabled={page >= audit.data.total_pages}
                onClick={() => setPage(page + 1)}
              >
                Next events
              </button>
            </div>
          </>
        ) : (
          <EmptyState title="No audit events match.">
            Audit capture begins at installation; earlier changes are not
            reconstructed.
          </EmptyState>
        )}
        <p className="field-help">{audit.data?.note}</p>
      </section>
    </>
  );
}
export default function DataQuality() {
  return (
    <RequireAuth admin>
      <Controls />
    </RequireAuth>
  );
}
