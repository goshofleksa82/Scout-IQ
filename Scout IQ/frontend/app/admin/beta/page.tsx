"use client";
import { useState } from "react";
import Link from "next/link";
import { RequireAuth } from "../../../components/auth";
import { useResource } from "../../../components/use-resource";
import { ErrorState, Loading } from "../../../components/ui";
import { api, queryString } from "../../../lib/api";
import {
  feedbackAreas,
  type Feedback,
  type FeedbackPage,
} from "../../../lib/product";
interface Metrics {
  analytics_opted_in: number;
  onboarding_completed: number;
  period_days: number;
  events: { event: string; count: number; accounts: number }[];
  feedback_statuses: Record<string, number>;
  note: string;
}
function Review({
  feedback,
  onSave,
}: {
  feedback: Feedback;
  onSave: () => void;
}) {
  const [status, setStatus] = useState(feedback.status),
    [priority, setPriority] = useState(feedback.priority),
    [note, setNote] = useState(feedback.admin_note || ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="panel beta-review">
      <div>
        <span className="position-badge">{feedback.category}</span>
        <strong>
          {feedbackAreas[feedback.area]} · {feedback.rating}/5 · Account #
          {feedback.author_id}
        </strong>
      </div>
      <p>{feedback.message}</p>
      <small>
        {feedback.follow_up
          ? "Author welcomes follow-up about this feedback."
          : "No follow-up requested."}
      </small>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api(`/admin/feedback/${feedback.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status, priority, admin_note: note }),
            });
            onSave();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="weight-grid">
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {["new", "triaged", "planned", "done", "wont_do"].map((v) => (
                <option key={v} value={v}>
                  {v.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {["low", "medium", "high", "urgent"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Private triage note
          <textarea
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button secondary" disabled={busy}>
          Save review
        </button>
      </form>
    </section>
  );
}
function Workspace() {
  const [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    feedback = useResource<FeedbackPage>(
      `/admin/feedback${queryString({ status, page })}`,
    ),
    metrics = useResource<Metrics>("/admin/product-metrics");
  return (
    <>
      <Link className="text-link" href="/admin">
        ← Administration
      </Link>
      <div className="page-heading workflow-heading">
        <div>
          <p className="eyebrow">LISTEN. REVIEW. IMPROVE.</p>
          <h1>Beta learning</h1>
          <p className="lead">
            Observed feature usage and structured feedback from actual
            submissions.
          </p>
        </div>
      </div>
      {metrics.loading ? (
        <Loading />
      ) : metrics.error ? (
        <ErrorState message={metrics.error} retry={metrics.reload} />
      ) : (
        metrics.data && (
          <>
            <div className="snapshot-grid">
              <div className="stat-card">
                <span className="eyebrow">USAGE OPT-INS</span>
                <strong>{metrics.data.analytics_opted_in}</strong>
                <p>Consenting accounts</p>
              </div>
              <div className="stat-card">
                <span className="eyebrow">SETUP COMPLETED</span>
                <strong>{metrics.data.onboarding_completed}</strong>
                <p>Accounts finishing orientation</p>
              </div>
            </div>
            <section className="panel">
              <h2>Feature activity · last {metrics.data.period_days} days</h2>
              {metrics.data.events.length ? (
                <div className="metric-list">
                  {metrics.data.events.map((row) => (
                    <div key={row.event}>
                      <span>{row.event.replaceAll("_", " ")}</span>
                      <strong>
                        {row.count}
                        <small> · {row.accounts} accounts</small>
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="field-help">
                  No opted-in feature activity has been recorded.
                </p>
              )}
              <p className="field-help">{metrics.data.note}</p>
            </section>
          </>
        )
      )}
      <section className="panel beta-triage-guide">
        <h2>Prioritize the blocked workflow</h2>
        <p className="field-help">
          Urgent: access-control or data-loss issues. High: a core scouting task
          is blocked. Medium: a repeated friction point with a workaround. Low:
          a minor refinement. Confirm reproducibility and impact before planning
          a change.
        </p>
        <label className="beta-filter">
          Feedback status
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {["new", "triaged", "planned", "done", "wont_do"].map((v) => (
              <option key={v} value={v}>
                {v.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </section>
      {feedback.loading ? (
        <Loading />
      ) : feedback.error ? (
        <ErrorState message={feedback.error} retry={feedback.reload} />
      ) : feedback.data?.feedback.length ? (
        <>
          {feedback.data.feedback.map((row) => (
            <Review
              key={`${row.id}-${row.updated_at}`}
              feedback={row}
              onSave={() => {
                feedback.reload();
                metrics.reload();
              }}
            />
          ))}
          <div className="pagination">
            <button
              className="button secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous feedback
            </button>
            <span>
              {page} / {feedback.data.total_pages}
            </span>
            <button
              className="button secondary"
              disabled={page >= feedback.data.total_pages}
              onClick={() => setPage(page + 1)}
            >
              Next feedback
            </button>
          </div>
        </>
      ) : (
        <div className="state-card">
          <h3>No feedback submitted yet.</h3>
          <p>
            Recruitment and real-user evaluation begin after the hosted beta is
            ready. No tester responses have been generated for this workspace.
          </p>
        </div>
      )}
    </>
  );
}
export default function BetaAdmin() {
  return (
    <RequireAuth admin>
      <Workspace />
    </RequireAuth>
  );
}
