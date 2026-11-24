"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { RequireAuth } from "../../../components/auth";
import { useResource } from "../../../components/use-resource";
import { EmptyState, ErrorState, Loading } from "../../../components/ui";
import { ReportEditor } from "../../../components/report-editor";
import { ReportContent } from "../../../components/report-content";
import { displayDate } from "../../../lib/analytics";
import type { Report, ReportValues, SubjectSnapshot } from "../../../lib/workflows";
interface History {
  revisions: { version: number; created_at: string; content: ReportValues; subject_snapshot: SubjectSnapshot | null }[];
  total: number;
  total_pages: number;
}
function Workspace() {
  const { id } = useParams<{ id: string }>(),
    params = useSearchParams(),
    [editing, setEditing] = useState(false),
    [page, setPage] = useState(1),
    [snapshot, setSnapshot] = useState<{
      version: number;
      content: ReportValues;
      subject_snapshot: SubjectSnapshot | null;
    } | null>(null);
  useEffect(() => {
    setEditing(false);
    setSnapshot(null);
  }, [id, params.get("revision")]);
  const report = useResource<Report>(
      `/reports/${id}${params.has("revision") ? "?revision=" + encodeURIComponent(params.get("revision") || "") : ""}`,
    ),
    history = useResource<History>(
      report.data ? `/reports/${id}/history?page=${page}` : null,
    );
  if (report.loading) return <Loading />;
  if (report.error)
    return <ErrorState message={report.error} retry={report.reload} />;
  if (!report.data)
    return (
      <EmptyState title="Report unavailable">
        Open one of your own scouting reports.
      </EmptyState>
    );
  const r = report.data;
  const subject = snapshot ? snapshot.subject_snapshot : r.subject_snapshot;
  return (
    <>
      <Link href="/reports" className="text-link">
        ← My reports
      </Link>
      <div className="report-topline">
        {r.player_id ? <Link className="text-link" href={`/players/${r.player_id}`}>Open player profile</Link>
          : <Link className="text-link" href="/prospects">Private prospects</Link>}
        <span className="muted">
          Revision {snapshot?.version || r.version} ·{" "}
          {snapshot
            ? "Historical copy"
            : `Updated ${displayDate(r.updated_at)}`}
        </span>
        <button
          className="button secondary"
          onClick={() => {
            setEditing(!editing);
            setSnapshot(null);
          }}
        >
          {editing ? "Read report" : "Edit report"}
        </button>
      </div>
      {editing ? (
        <ReportEditor
          key={`${r.id}-${r.version}`}
          report={r}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="workflow-grid">
          <section className="panel">
            {subject ? <p><strong>{subject.name}</strong>{subject.position ? ` · ${subject.position}` : ""}{subject.club ? ` · ${subject.club}` : ""}</p>
              : <p>Player identity was unavailable in this revision’s saved record.</p>}
            <ReportContent values={snapshot?.content || r} />
            {snapshot && (
              <button
                className="button secondary"
                onClick={() => setSnapshot(null)}
              >
                Return to latest revision
              </button>
            )}
          </section>
          <section className="panel">
            <h2>Revision history</h2>
            <p className="field-help">
              Each save retains the previous observations. History is private to
              the report author.
            </p>
            {history.loading ? (
              <Loading />
            ) : history.error ? (
              <ErrorState message={history.error} retry={history.reload} />
            ) : (
              history.data?.revisions.map((row) => (
                <button
                  key={row.version}
                  className={`history-row ${snapshot?.version === row.version ? "selected" : ""}`}
                  onClick={() =>
                    setSnapshot({ version: row.version, content: row.content, subject_snapshot: row.subject_snapshot })
                  }
                >
                  <strong>Revision {row.version}</strong>
                  <span>{displayDate(row.created_at)}</span>
                  <small>{row.content.title}</small>
                </button>
              ))
            )}
            {history.data && history.data.total_pages > 1 && (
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
          </section>
        </div>
      )}
    </>
  );
}
export default function ReportDetail() {
  return (
    <RequireAuth>
      <Suspense fallback={<Loading />}>
        <Workspace />
      </Suspense>
    </RequireAuth>
  );
}
