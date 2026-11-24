import Link from "next/link";
export default function BetaUse() {
  return (
    <div className="panel prose legal-page">
      <p className="eyebrow">BETA USE OVERVIEW</p>
      <h1>Use evidence with context.</h1>
      <p className="lead">
        ScoutIQ is an evaluation workspace in beta preparation. This overview is
        not a finalized service agreement.
      </p>
      <h2>Your data and observations</h2>
      <p>
        Import or share football data only when you have permission for its
        storage, processing and intended redistribution. Preserve source
        attribution and usage conditions. Write your own observations and avoid
        unnecessary personal or sensitive information.
      </p>
      <h2>Interpreting the analytics</h2>
      <p>
        Scores are uncalibrated statistical decision support, with configurable
        criteria and sample-dependent percentiles. Position, source, season and
        playing time affect comparisons. Missing data is not estimated. Combine
        results with video, tactical context and professional judgment.
      </p>
      <h2>Historical demonstration evidence</h2>
      <p>
        The licensed demo is a historical snapshot, with documented
        transformations and limitations. It does not describe current club
        membership or present-day player performance. Read the{" "}
        <Link href="/data-notes">data notes and attribution</Link>.
      </p>
      <h2>Operator requirements before launch</h2>
      <p>
        Finalize the operator identity, eligibility and account rules,
        acceptable use, data ownership and permissions, availability
        limitations, deletion and export procedures, complaint handling,
        liability terms and governing law with an appropriate reviewer. Hosting
        and real beta participation are deferred. No payment, subscription or
        binding terms-acceptance flow is enabled.
      </p>
      <Link className="text-link" href="/feedback">
        Share a workflow issue →
      </Link>
    </div>
  );
}
