"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "../../../components/auth";
import { ReportEditor } from "../../../components/report-editor";
import { Loading } from "../../../components/ui";
function Create() {
  const params = useSearchParams(),
    player = Number(params.get("player")),
    prospect = Number(params.get("prospect"));
  return (
    <>
      <Link className="text-link" href="/reports">
        ← My reports
      </Link>
      <div className="page-heading workflow-heading">
        <div>
          <p className="eyebrow">THE HUMAN SIDE OF SCOUTING</p>
          <h1>Write a scouting report</h1>
          <p className="lead">A clear structure for your own observations.</p>
        </div>
      </div>
      <ReportEditor
        initialProspect={Number.isSafeInteger(prospect) && prospect > 0 ? prospect : undefined}
        initialPlayer={
          Number.isSafeInteger(player) && player > 0 ? player : undefined
        }
      />
    </>
  );
}
export default function NewReport() {
  return (
    <RequireAuth>
      <Suspense fallback={<Loading />}>
        <Create />
      </Suspense>
    </RequireAuth>
  );
}
