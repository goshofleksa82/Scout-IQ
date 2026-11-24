"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { useResource } from "./use-resource";
import { AnimatedNumber, PitchVisual } from "./motion";
import { ClubBadge } from "./club-ui";
import type { ClubDirectory } from "../lib/clubs";
import type { PlayerPage } from "../lib/api";
export function ShowcaseHero() {
  const clubs = useResource<ClubDirectory>(
      "/club-directory?page_size=2&sort_by=matches",
    ),
    players = useResource<PlayerPage>("/players?page_size=1"),
    matches = useResource<{ total: number }>("/matches?page_size=1");
  return (
    <section className="showcase-hero">
      <div className="showcase-hero-copy">
        <span className="section-tag">
          <span className="status-dot" />
          THE FOOTBALL INTELLIGENCE WORKSPACE
        </span>
        <h1>
          See the player.
          <br />
          Read the club.
          <br />
          <span>Find your edge.</span>
        </h1>
        <p>
          Go beyond the individual. Connect player evidence, club performance
          and your scouting perspective in one considered workspace.
        </p>
        <div className="showcase-actions">
          <Link href="/clubs" className="button">
            Explore club intelligence <ArrowRight size={17} />
          </Link>
          <Link href="/players" className="showcase-secondary">
            Discover players <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="showcase-real-counts">
          <div>
            <strong>
              <AnimatedNumber value={players.data?.total} />
            </strong>
            <span>PLAYER RECORDS</span>
          </div>
          <div>
            <strong>
              <AnimatedNumber value={clubs.data?.total} />
            </strong>
            <span>CLUB RECORDS</span>
          </div>
          <div>
            <strong>
              <AnimatedNumber value={matches.data?.total} />
            </strong>
            <span>RECORDED MATCHES</span>
          </div>
        </div>
        <small>
          Explore the source, historical period and coverage behind every
          sample.
        </small>
      </div>
      <div className="showcase-stage">
        <span className="stage-topline">
          <i /> CONNECT THE EVIDENCE
        </span>
        <PitchVisual />
        <div className="stage-club-stack">
          {clubs.data?.clubs.map((club, i) => (
            <Link
              key={club.id}
              href={`/clubs/${club.id}`}
              className={`stage-club stage-club-${i}`}
            >
              <ClubBadge name={club.name} />
              <span>
                <small>{club.country || "CLUB RECORD"}</small>
                <strong>{club.name}</strong>
                <i>
                  {club.matches_recorded} recorded matches · {club.squad_count}{" "}
                  observed players
                </i>
              </span>
              <ChevronRight size={17} />
            </Link>
          ))}
        </div>
        <span className="stage-bottomline">PLAYER ↔ CLUB ↔ CONTEXT</span>
      </div>
    </section>
  );
}
