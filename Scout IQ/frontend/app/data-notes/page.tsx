export default function DataNotes() {
  return (
    <div className="panel prose legal-page">
      <p className="eyebrow">EVIDENCE, PERIOD & ATTRIBUTION</p>
      <h1>Know the demonstration data.</h1>
      <p className="lead">
        The historical showcases use licensed real observations. Imports are
        explicit operator actions that preserve existing workspace records.
      </p>
      <h2>Source and permission</h2>
      <p>
        Pappalardo et al. (2019),{" "}
        <a
          className="text-link"
          href="https://www.nature.com/articles/s41597-019-0247-7"
        >
          A public data set of spatio-temporal match events in soccer
          competitions
        </a>
        , Scientific Data 6, 236. The source collection is{" "}
        <a
          className="text-link"
          href="https://doi.org/10.6084/m9.figshare.c.4415000"
        >
          Soccer match event dataset on Figshare
        </a>
        , published under{" "}
        <a
          className="text-link"
          href="https://creativecommons.org/licenses/by/4.0/"
        >
          CC BY 4.0
        </a>
        .
      </p>
      <h2>Professional clubs · England 2017–18</h2>
      <p>
        The club showcase contains 20 professional clubs, 515 observed players,
        380 source match results and 10,277 validated appearance samples. Ages
        are as of 13 May 2018. A player's club means their last observed club in
        this historical sample, not their current club or contract.
      </p>
      <p>
        Final scores come directly from the source match records and include
        team own-goal credits. Points use three for a win and one for a draw.
        The derived table does not apply sanctions or competition-specific
        tiebreak rules. It is not an independently verified official table.
      </p>
      <p>
        Appearance minutes use lineups, substitution minutes and dismissal tags,
        rounded up to whole dismissal minutes and capped at 90; added time is
        excluded. Assists use source tag 301. There are 166 omitted appearance
        samples because of unavailable substitutions, unknown attributable
        events, goal-field discrepancies or zero reconstructable regulation
        minutes. Their roster entries remain visible in coverage counts.
      </p>
      <p>
        Historical membership intervals follow observed appearance spells;
        actual contract and transfer dates are not inferred. Club player metrics
        use the club represented in each match, including transferred players.
        Missing appearance samples can make totals incomplete.
      </p>
      <h2>Tournament showcase · World Cup 2018</h2>
      <p>
        The demonstration subset follows France and Croatia at the 2018 World
        Cup. Team labels refer to national teams in that tournament. Player ages
        are calculated at 15 July 2018. These records do not describe
        present-day ages, professional clubs or performance.
      </p>
      <h2>Derived appearance metrics</h2>
      <p>
        Minutes use starting lineups and recorded substitution minutes, capped
        at regulation or extra-time duration and excluding added time.
        Unreconstructable late-substitution samples are omitted. Shot counts
        include shot events, free-kick shots and in-match penalties; shoot-outs
        are excluded. Goals use goal-tagged shots, and assists use the recorded
        formation values when available. Pass counts use pass events and their
        accuracy tags. Tackles and progressive actions remain missing because
        the subset does not supply equivalent definitions.
      </p>
      <h2>Coverage and limitations</h2>
      <p>
        The subset, transformation manifest and validation report accompany the
        demo loader. Values are derived from the source feed rather than
        independently verified official totals. Missing fields, omitted
        appearances, broad provider position groups, small tournament samples
        and event-definition differences limit comparisons. The original records
        in an existing workspace are preserved and are not automatically
        relicensed by this demo.
      </p>
      <h2>Presentation</h2>
      <p>
        Club monograms and pitch graphics are original ScoutIQ illustrations,
        not official club crests. Motion can be paused from the top bar and
        follows the system's reduced-motion preference.
      </p>
    </div>
  );
}
