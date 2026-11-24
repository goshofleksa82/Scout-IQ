"use client";
import { useState } from "react";
import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { RequireAuth } from "../../components/auth";
import { useResource } from "../../components/use-resource";
import { EmptyState, ErrorState, Loading } from "../../components/ui";
import { displayDate } from "../../lib/analytics";
import { recommendationLabels, type ReportPage } from "../../lib/workflows";
function Workspace() {
  const [page, setPage] = useState(1),
    reports = useResource<ReportPage>(`/reports?page=${page}`);
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR PERSPECTIVE. RECORDED.</p>
          <h1>My scouting reports</h1>
          <p className="lead">
            Bring observed evidence and your scouting judgment together.
          </p>
        </div>
        <Link className="button" href="/reports/new">
          <FilePlus2 size={15} />
          Write a report
        </Link>
      </div>
      {reports.loading ? (
        <Loading />
      ) : reports.error ? (
        <ErrorState message={reports.error} retry={reports.reload} />
      ) : reports.data?.reports.length ? (
        <>
          <div className="report-cards">
            {reports.data.reports.map((r) => (
              <Link
                className="panel report-card"
                href={`/reports/${r.id}`}
                key={r.id}
              >
                <div>
                  <span className="eyebrow">
                    PRIVATE REPORT · REVISION {r.version}
                  </span>
                  <h2>{r.title}</h2>
                  <p>
                    {r.summary ||
                      "Open this report to read the structured observations."}
                  </p>
                </div>
                <div>
                  <span className="position-badge">
                    {recommendationLabels[r.recommendation]}
                  </span>
                  <span>Updated {displayDate(r.updated_at)}</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="pagination">
            <button
              className="button secondary"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span>
              Page {page} of {reports.data.total_pages}
            </span>
            <button
              className="button secondary"
              disabled={page >= reports.data.total_pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      ) : (
        <EmptyState title="Put your perspective on record.">
          Create a structured report for a player you have observed. Your
          reports stay private to your account.
        </EmptyState>
      )}
    </>
  );
}
export default function Reports() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
