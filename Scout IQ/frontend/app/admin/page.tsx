import Link from "next/link";
import { RequireAuth } from "../../components/auth";

export default function Administration() {
  return (
    <RequireAuth admin>
      <div className="page-heading">
        <div>
          <h1>Administration</h1>
          <p className="lead">Manage data quality, audit activity and beta feedback.</p>
        </div>
      </div>
      <div className="workflow-grid">
        <section className="panel">
          <h2>Data quality and audit</h2>
          <p>Review catalogue integrity and see who changed records.</p>
          <Link className="button secondary" href="/admin/data">Open data quality</Link>
        </section>
        <section className="panel">
          <h2>Beta feedback</h2>
          <p>Review submitted feedback and activity from consenting users.</p>
          <Link className="button secondary" href="/admin/beta">Open beta feedback</Link>
        </section>
      </div>
    </RequireAuth>
  );
}
