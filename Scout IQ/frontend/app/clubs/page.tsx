"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Building2,
} from "lucide-react";
import { useResource } from "../../components/use-resource";
import { ClubBadge, ClubCard } from "../../components/club-ui";
import { AnimatedNumber, PitchVisual } from "../../components/motion";
import { EmptyState, ErrorState, Loading } from "../../components/ui";
import { clubQuery, type ClubDirectory } from "../../lib/clubs";
function Directory() {
  const params = useSearchParams(),
    router = useRouter(),
    raw = params.toString();
  const [term, setTerm] = useState(params.get("name") || ""),
    [country, setCountry] = useState(params.get("country") || ""),
    [competition, setCompetition] = useState(
      params.get("competition_id") || "",
    );
  useEffect(() => {
    setTerm(params.get("name") || "");
    setCountry(params.get("country") || "");
    setCompetition(params.get("competition_id") || "");
  }, [raw]);
  let query = "",
    invalid = "";
  try {
    query = clubQuery({
      sort_by: "matches",
      ...Object.fromEntries(params.entries()),
      page_size: "12",
    });
  } catch (e) {
    invalid = (e as Error).message;
  }
  const resource = useResource<ClubDirectory>(
      invalid ? null : `/club-directory?${query}`,
    ),
    data = resource.data,
    featured = data?.clubs[0];
  function navigate(page = 1, sort = params.get("sort_by") || "matches") {
    router.push(
      "/clubs?" +
        clubQuery({
          name: term,
          country,
          competition_id: competition,
          page: String(page),
          sort_by: sort,
        }),
    );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">BEYOND THE INDIVIDUAL</p>
          <h1>
            Club intelligence<span className="heading-dot">.</span>
          </h1>
          <p className="lead">
            See the collective. Understand the context behind every player.
          </p>
        </div>
        <Link className="button secondary" href="/clubs/compare">
          Compare clubs <ArrowUpRight size={16} />
        </Link>
      </div>
      <section className="club-discovery-hero">
        <div>
          <span className="section-tag dark">
            <span className="status-dot" />A WIDER VIEW OF THE GAME
          </span>
          <h2>
            Every player belongs
            <br />
            to a bigger picture.
          </h2>
          <p>
            Explore club results, observed squads and the patterns that connect
            them. One workspace. A deeper perspective.
          </p>
          <div className="discovery-hero-numbers">
            <span>
              <b>
                <AnimatedNumber value={data?.total} />
              </b>{" "}
              clubs to explore
            </span>
            <span>
              <Building2 size={20} /> Team context.
              <br />
              Sharper questions.
            </span>
          </div>
          <Link href="/players" className="text-link">
            Return to player discovery <ArrowRight size={15} />
          </Link>
        </div>
        <PitchVisual />
        {featured && (
          <Link href={`/clubs/${featured.id}`} className="floating-club">
            <ClubBadge name={featured.name} />
            <span>
              <small>EXPLORE A CLUB</small>
              <strong>{featured.name}</strong>
              <i>{featured.matches_recorded} recorded matches</i>
            </span>
            <ArrowUpRight size={19} />
          </Link>
        )}
      </section>
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR CLUB DISCOVERY DESK</span>
          <h2>Find the context that matters.</h2>
        </div>
        <span className="result-count">
          {data?.total ?? "—"} matching clubs
        </span>
      </div>
      <form
        className="club-search"
        onSubmit={(e) => {
          e.preventDefault();
          navigate();
        }}
      >
        <label className="club-search-name">
          <Search size={18} />
          <input
            aria-label="Club name"
            placeholder="Search a club…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        <label>
          <span>Country</span>
          <select
            aria-label="Club country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">All countries</option>
            {data?.filters.countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Competition</span>
          <select
            aria-label="Club competition"
            value={competition}
            onChange={(e) => setCompetition(e.target.value)}
          >
            <option value="">All competitions</option>
            {data?.filters.competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button className="button" type="submit">
          Discover <ArrowRight size={16} />
        </button>
      </form>
      <div className="club-result-tools">
        <p>Club monograms are original ScoutIQ graphics.</p>
        <label>
          Sort by{" "}
          <select
            aria-label="Sort clubs"
            value={params.get("sort_by") || "matches"}
            onChange={(e) => navigate(1, e.target.value)}
          >
            <option value="matches">Most recorded matches</option>
            <option value="squad">Largest observed squad</option>
            <option value="name">Club name</option>
          </select>
        </label>
      </div>
      {invalid ? (
        <ErrorState message={invalid} />
      ) : resource.loading ? (
        <Loading label="Discovering clubs…" />
      ) : resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : !data?.clubs.length ? (
        <EmptyState title="A different brief might help.">
          Try a different club name, country or competition.
        </EmptyState>
      ) : (
        <div className="club-card-grid">
          {data.clubs.map((club, index) => (
            <ClubCard key={club.id} club={club} index={index} />
          ))}
        </div>
      )}
      {!!data?.total && (
        <nav aria-label="Club result pages" className="club-pagination">
          <button
            className="button secondary"
            disabled={data.page <= 1 || resource.loading}
            onClick={() => navigate(data.page - 1)}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span>
            Page {data.page} of {data.total_pages}
          </span>
          <button
            className="button secondary"
            disabled={data.page >= data.total_pages || resource.loading}
            onClick={() => navigate(data.page + 1)}
          >
            Next <ChevronRight size={16} />
          </button>
        </nav>
      )}
      {data && (
        <aside className="club-evidence-note">
          <span className="note-icon">i</span>
          <p>
            {data.note} Open a club to inspect its season, source and coverage.
          </p>
        </aside>
      )}
    </>
  );
}
export default function Clubs() {
  return (
    <Suspense fallback={<Loading />}>
      <Directory />
    </Suspense>
  );
}
