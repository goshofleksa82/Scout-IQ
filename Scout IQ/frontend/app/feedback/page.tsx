"use client";
import { useState } from "react";
import { RequireAuth } from "../../components/auth";
import { useResource } from "../../components/use-resource";
import { ErrorState, Loading } from "../../components/ui";
import { api } from "../../lib/api";
import { displayDate } from "../../lib/analytics";
import {
  feedbackAreas,
  feedbackCategories,
  feedbackValues,
  recordFeature,
  type FeedbackPage,
} from "../../lib/product";
function Workspace() {
  const [values, setValues] = useState({
      category: "usability",
      area: "search",
      rating: 3,
      message: "",
      follow_up: false,
    }),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(false);
  const history = useResource<FeedbackPage>(`/feedback?page=${page}`);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      await api("/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(feedbackValues(values)),
      });
      void recordFeature("feedback_submitted");
      setValues({ ...values, message: "" });
      setSuccess(true);
      history.reload();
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
          <p className="eyebrow">HELP SHAPE A MORE USEFUL WORKSPACE</p>
          <h1>Beta feedback</h1>
          <p className="lead">
            Tell us what you were trying to do, what happened, and what would
            help.
          </p>
        </div>
      </div>
      <div className="workflow-grid">
        <section className="panel">
          <h2>Your experience</h2>
          <p className="field-help">
            Your feedback is visible to your account and workspace
            administrators. Avoid player-sensitive observations or personal
            information.
          </p>
          <form onSubmit={submit}>
            <div className="weight-grid">
              <label>
                Feedback type
                <select
                  value={values.category}
                  onChange={(e) =>
                    setValues({ ...values, category: e.target.value })
                  }
                >
                  {Object.entries(feedbackCategories).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Feature
                <select
                  value={values.area}
                  onChange={(e) =>
                    setValues({ ...values, area: e.target.value })
                  }
                >
                  {Object.entries(feedbackAreas).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              How useful was this part of the workspace?
              <select
                value={values.rating}
                onChange={(e) =>
                  setValues({ ...values, rating: Number(e.target.value) })
                }
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option value={n} key={n}>
                    {n} / 5
                    {n === 1
                      ? " · not useful"
                      : n === 5
                        ? " · very useful"
                        : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              What should we understand?
              <textarea
                required
                minLength={10}
                maxLength={3000}
                rows={7}
                value={values.message}
                onChange={(e) =>
                  setValues({ ...values, message: e.target.value })
                }
                placeholder="My task was… I expected… What happened was…"
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={values.follow_up}
                onChange={(e) =>
                  setValues({ ...values, follow_up: e.target.checked })
                }
              />
              <span>
                I’m happy for the workspace operator to follow up about this
                feedback.
              </span>
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {success && (
              <p className="success-message" role="status">
                Your feedback is saved. Thank you for describing your
                experience.
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy ? "Saving…" : "Submit feedback"}
            </button>
          </form>
        </section>
        <section className="panel">
          <h2>Your submitted feedback</h2>
          {history.loading ? (
            <Loading />
          ) : history.error ? (
            <ErrorState message={history.error} retry={history.reload} />
          ) : history.data?.feedback.length ? (
            <>
              {history.data.feedback.map((r) => (
                <div className="feedback-history-row" key={r.id}>
                  <span className="position-badge">
                    {r.status.replaceAll("_", " ")}
                  </span>
                  <strong>
                    {feedbackAreas[r.area]} · {r.rating}/5
                  </strong>
                  <p>{r.message}</p>
                  <small>Submitted {displayDate(r.created_at)}</small>
                </div>
              ))}
              {history.data.total_pages > 1 && (
                <div className="pagination">
                  <button
                    className="button secondary"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    {page} / {history.data.total_pages}
                  </span>
                  <button
                    className="button secondary"
                    disabled={page >= history.data.total_pages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="field-help">
              Your feedback will appear here after submission.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
export default function Feedback() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
