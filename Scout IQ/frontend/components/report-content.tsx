import {
  reportSections,
  recommendationLabels,
  type ReportValues,
} from "../lib/workflows";
import { displayDate } from "../lib/analytics";
export function ReportContent({ values }: { values: ReportValues }) {
  return (
    <article className="report-content">
      <p className="eyebrow">PRIVATE SCOUTING OBSERVATION</p>
      <h1>{values.title}</h1>
      <div className="report-meta">
        <span>Observed {displayDate(values.observed_on)}</span>
        <span className="position-badge">
          {recommendationLabels[values.recommendation]}
        </span>
      </div>
      <section>
        <h2>Observation context</h2>
        <p>{values.context || "No context recorded."}</p>
      </section>
      {Object.entries(reportSections).map(([key, label]) => (
        <section key={key}>
          <h2>{label}</h2>
          <p>
            {values[key as keyof typeof reportSections] ||
              "No observations recorded."}
          </p>
        </section>
      ))}
    </article>
  );
}
