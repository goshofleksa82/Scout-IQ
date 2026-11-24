export default function Methodology() {
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">READ THE GAME, AND THE NUMBERS</p>
          <h1>Evidence with context.</h1>
          <p className="lead">
            Understand what a metric can tell you before making it part of a
            scouting decision.
          </p>
        </div>
      </div>
      <div className="methodology-grid">
        <article className="panel prose">
          <span className="step-marker">01</span>
          <h2>Two distinct views of performance.</h2>
          <p>
            Reported player totals preserve the figures in your source records.
            Season analytics are calculated from underlying finished-match
            statistics. They remain separate so a partial match dataset cannot
            silently replace reported totals.
          </p>
          <h3>Rates per 90 minutes</h3>
          <p>
            Recorded actions × 90 ÷ recorded minutes. A zero denominator or
            missing input leaves the metric unavailable.
          </p>
        </article>
        <article className="panel prose">
          <span className="step-marker">02</span>
          <h2>Compare relevant peers.</h2>
          <p>
            Position groups, seasons, data providers and playing-time thresholds
            define a comparison. Tied values share their ranking, and a single
            player has no meaningful peer percentile.
          </p>
          <p>
            Similarity describes a statistical profile within that comparison
            group. Use it alongside role, league, opposition and video evidence.
          </p>
        </article>
        <article className="panel prose">
          <span className="step-marker">03</span>
          <h2>See how the score was built.</h2>
          <p>
            Scouting scores expose their metric weights, percentile
            contributions, model version and comparison group. Required missing
            inputs prevent a score. Built-in criteria are configurable and
            uncalibrated.
          </p>
          <p>
            Goalkeeper metrics cover distribution. Saves and shot-quality
            evidence are not represented by these criteria.
          </p>
        </article>
        <article className="panel prose">
          <span className="step-marker">04</span>
          <h2>Let missing data stay missing.</h2>
          <p>
            Missing measurements are displayed as unavailable. They are not
            converted into zero, and gaps between observed matches are not
            filled with invented performances.
          </p>
          <p>
            Trend signals are exploratory and sample-dependent. Tactical
            changes, opposition and related match observations can influence the
            result.
          </p>
        </article>
      </div>
    </>
  );
}
