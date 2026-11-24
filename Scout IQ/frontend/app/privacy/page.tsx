import Link from "next/link";
export default function Privacy() {
  return (
    <div className="panel prose legal-page">
      <p className="eyebrow">BETA PRIVACY OVERVIEW</p>
      <h1>Your account and scouting work</h1>
      <p className="lead">
        This describes the implemented beta controls. The operator must complete
        the legal and hosting details before inviting external testers.
      </p>
      <h2>What the application stores</h2>
      <p>
        Your username, email address, a password hash, session records, private
        watchlists, scouting reports and their revisions, and submitted
        feedback. Refresh tokens are stored as hashes; access tokens remain in
        browser memory.
      </p>
      <h2>Who can see your work</h2>
      <p>
        Watchlists and reports are restricted to their owner, including when
        another account is an administrator. Submitted feedback is visible to
        its author and workspace administrators. Administrators review
        data-quality checks and audit metadata. Database and hosting operators
        have infrastructure responsibilities and require appropriate access
        controls.
      </p>
      <h2>Optional feature usage</h2>
      <p>
        Usage collection is off by default. If you opt in, approved feature
        names and times are stored against your account. Search terms, player
        selections, report text, IP addresses and device identifiers are not
        stored as product events. You can opt out in{" "}
        <Link href="/account">your account</Link>; opting out deletes your
        feature events. The event retention target is 90 days; the expiry job
        must be enabled when hosting is configured.
      </p>
      <h2>Cookies and logs</h2>
      <p>
        An HttpOnly refresh cookie supports sign-in. A non-secret sessionStorage
        marker remembers sign-out in a tab. Request logs use route templates,
        status, duration and request IDs; they omit query strings and request
        bodies. Audit metadata records attributable changes while excluding
        credentials, contact details and private observation text.
      </p>
      <h2>Before external beta access</h2>
      <p>
        The operator must identify the data controller and privacy contact,
        confirm hosting location and processors, set retention and deletion
        procedures, explain applicable rights, and review the final notice for
        the intended jurisdiction. These details have not been supplied. Avoid
        unnecessary personal or sensitive information in observations and
        feedback.
      </p>
      <Link className="text-link" href="/onboarding">
        Return to orientation →
      </Link>
    </div>
  );
}
