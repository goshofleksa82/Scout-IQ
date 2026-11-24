"use client";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, MapPin, Users, Flag } from "lucide-react";
import { clubHue, type ClubCardData, type ClubSummary } from "../lib/clubs";
import { AnimatedNumber } from "./motion";
import { formatNumber } from "./ui";
export function ClubBadge({
  name,
  large = false,
}: {
  name: string;
  large?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .filter((p) => !["FC", "AFC", "Club"].includes(p))
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  return (
    <span
      className={`club-badge ${large ? "large" : ""}`}
      style={{ "--club-hue": clubHue(name) } as React.CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 116">
        <path d="M8 8 L50 2 L92 8 L92 60 Q91 89 50 111 Q9 89 8 60 Z" />
        <path
          className="badge-inset"
          d="M17 17 L50 12 L83 17 L83 59 Q80 81 50 100 Q20 81 17 59 Z"
        />
      </svg>
      <span>{initials}</span>
      <i>SCOUTIQ</i>
    </span>
  );
}
export function ClubCard({
  club,
  index = 0,
}: {
  club: ClubCardData;
  index?: number;
}) {
  return (
    <Link
      href={`/clubs/${club.id}`}
      className="club-card"
      style={
        {
          "--i": index,
          "--club-hue": clubHue(club.name),
        } as React.CSSProperties
      }
    >
      <div className="club-card-top">
        <ClubBadge name={club.name} />
        <span className="club-card-link">
          <ArrowUpRight size={18} />
        </span>
      </div>
      <span className="eyebrow">{club.competition || "CLUB RECORD"}</span>
      <h2>{club.name}</h2>
      <p>
        <MapPin size={12} />
        {club.country || "Country unspecified"}
      </p>
      <div className="club-card-stats">
        <span>
          <Users size={14} />
          <b>{formatNumber(club.squad_count)}</b>{" "}
          {club.observed_players ? "observed players" : "player records"}
        </span>
        <span>
          <Flag size={14} />
          <b>{formatNumber(club.matches_recorded)}</b> matches
        </span>
      </div>
      <div className="club-card-footer">
        Explore club intelligence <ArrowRight size={15} />
      </div>
    </Link>
  );
}
export function FormChip({ outcome }: { outcome: string | null }) {
  return (
    <span
      className={`form-chip form-${outcome || "unknown"}`}
      title={
        outcome === "W"
          ? "Win"
          : outcome === "D"
            ? "Draw"
            : outcome === "L"
              ? "Loss"
              : "Score unavailable"
      }
    >
      {outcome || "—"}
    </span>
  );
}
export function ClubStat({
  label,
  value,
  digits = 0,
  note,
}: {
  label: string;
  value: number | null | undefined;
  digits?: number;
  note?: string;
}) {
  return (
    <div className="club-stat">
      <span className="eyebrow">{label}</span>
      <strong>
        <AnimatedNumber value={value} digits={digits} />
      </strong>
      {note && <p>{note}</p>}
    </div>
  );
}
export function ResultSplit({
  label,
  summary,
}: {
  label: string;
  summary?: ClubSummary;
}) {
  const n = summary?.played || 0;
  return (
    <div className="result-split">
      <div>
        <strong>{label}</strong>
        <span>{n} scored matches</span>
      </div>
      <div className="result-split-bar" aria-hidden="true">
        {(["wins", "draws", "losses"] as const).map((key, i) => (
          <i
            key={key}
            className={`split-${i}`}
            style={{ width: `${n ? (100 * (summary?.[key] || 0)) / n : 0}%` }}
          />
        ))}
      </div>
      <p>
        <span>{summary?.wins ?? "—"} wins</span>
        <span>{summary?.draws ?? "—"} draws</span>
        <span>{summary?.losses ?? "—"} losses</span>
      </p>
    </div>
  );
}
