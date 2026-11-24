"use client";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Database,
  Flag,
  ScanLine,
  Users,
} from "lucide-react";
import { useResource } from "../components/use-resource";
import { ErrorState, Initials, Loading, formatNumber } from "../components/ui";
import type { PlayerPage } from "../lib/api";
import { useAuth } from "../components/auth";
import { Landing } from "../components/landing";
import type { Preferences } from "../lib/product";
import type { ClubDirectory } from "../lib/clubs";
import { AnimatedNumber } from "../components/motion";
export default function Home() {
  const { user, loading } = useAuth();
  const players = useResource<PlayerPage>(user ? "/players?page_size=3" : null);
  const matches = useResource<{ total: number }>(
    user ? "/matches?page_size=1" : null,
  );
  const prefs = useResource<Preferences>(user ? "/product/preferences" : null);
  const clubs = useResource<ClubDirectory>(
    user ? "/club-directory?page_size=1" : null,
  );
  if (loading) return <Loading label="Opening your workspace…" />;
  if (!user) return <Landing />;
  return (
    <>
      {prefs.data && !prefs.data.onboarding_completed_at && (
        <aside className="context-note">
          <span className="note-icon">i</span>
          <div>
            <strong>Make the workspace your own.</strong>
            <p>
              A short orientation covers evidence, private scouting work and
              optional usage preferences.
            </p>
          </div>
          <Link href="/onboarding">Get started →</Link>
        </aside>
      )}
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR SCOUTING DESK</p>
          <h1>A clearer view of the game.</h1>
          <p className="lead">
            Discover players. Read the club. Build your own perspective.
          </p>
        </div>
        <span className="section-tag">
          <span className="status-dot" /> ScoutIQ workspace
        </span>
      </div>
      <section className="overview-hero">
        <div>
          <p className="eyebrow">FROM DATA TO YOUR NEXT DISCOVERY</p>
          <h2>
            See the collective.
            <br />
            <span>Find your next perspective.</span>
          </h2>
          <p>
            A connected workspace for player and club intelligence, transparent
            analytics, and informed scouting.
          </p>
          <Link className="button lime" href="/clubs">
            Explore club intelligence <ArrowRight size={17} />
          </Link>
        </div>
        <div className="pitch-illustration" aria-hidden="true">
          <div className="pitch-midline" />
          <div className="pitch-circle" />
          <div className="pitch-box left" />
          <div className="pitch-box right" />
          <span className="pitch-dot one" />
          <span className="pitch-dot two" />
          <span className="pitch-dot three" />
          <span className="pitch-caption">
            A DIFFERENT PERSPECTIVE ON PERFORMANCE
          </span>
        </div>
      </section>
      <section className="stat-grid" aria-label="Workspace data summary">
        <div className="stat-card">
          <span className="stat-icon">
            <Users size={21} />
          </span>
          <span className="eyebrow">PLAYER RECORDS</span>
          <strong>
            <AnimatedNumber value={players.data?.total} />
          </strong>
          <p>In your player database</p>
        </div>
        <div className="stat-card">
          <span className="stat-icon">
            <Flag size={21} />
          </span>
          <span className="eyebrow">RECORDED MATCHES</span>
          <strong>
            <AnimatedNumber value={matches.data?.total} />
          </strong>
          <p>Evidence for season analytics</p>
        </div>
        <div className="stat-card">
          <span className="stat-icon">
            <ScanLine size={21} />
          </span>
          <span className="eyebrow">CLUB RECORDS</span>
          <strong>
            <AnimatedNumber value={clubs.data?.total} />
          </strong>
          <p>Explore results and squad evidence</p>
        </div>
      </section>
      <div className="section-heading">
        <div>
          <span className="eyebrow">BEGIN YOUR DISCOVERY</span>
          <h2>Inside your player database</h2>
        </div>
        <Link href="/players" className="text-link">
          View all players <ArrowUpRight size={16} />
        </Link>
      </div>
      {players.loading ? (
        <Loading />
      ) : players.error ? (
        <ErrorState message={players.error} retry={players.reload} />
      ) : (
        <div className="player-preview-grid">
          {players.data?.players.map((player) => (
            <Link
              href={`/players/${player.id}`}
              className="player-preview"
              key={player.id}
            >
              <div className="player-preview-top">
                <Initials name={player.name} />
                <span className="position-badge">{player.position}</span>
              </div>
              <h3>{player.name}</h3>
              <p>{player.club}</p>
              <div className="preview-footer">
                <span>{player.age} years</span>
                <span>{formatNumber(player.minutes_played)} reported min</span>
              </div>
            </Link>
          ))}
          {players.data?.total === 0 && (
            <div className="state-card">
              <Database size={25} />
              <h3>Your evidence base starts here.</h3>
              <p>Add your licensed player data to begin exploring.</p>
            </div>
          )}
        </div>
      )}
      <aside className="context-note">
        <span className="note-icon">i</span>
        <div>
          <strong>Know the evidence behind the number.</strong>
          <p>
            Reported player totals and match-derived analytics are kept
            distinct. Missing evidence stays visible.
          </p>
        </div>
        <Link href="/methodology">
          Our methodology <ArrowRight size={15} />
        </Link>
      </aside>
    </>
  );
}
