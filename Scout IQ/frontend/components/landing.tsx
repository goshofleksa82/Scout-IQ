import Link from "next/link";
import { ShowcaseHero } from "./showcase-hero";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChartNoAxesCombined,
  FilePenLine,
  Search,
} from "lucide-react";
export function Landing() {
  return (
    <>
      <ShowcaseHero />
      <section className="landing-featured">
        <div>
          <p className="eyebrow">THE WORK BEHIND A BETTER SHORTLIST</p>
          <h2>A connected view of your next discovery.</h2>
          <p>
            Bring player search, club results and your scouting notes into one
            clear workflow. Every score exposes its components. Every missing
            measurement stays visible.
          </p>
          <Link className="text-link" href="/methodology">
            Explore our methodology <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="landing-flow" aria-label="Scouting workflow">
          <span>
            <Search size={17} />
            Discover players
          </span>
          <i>↓</i>
          <span>
            <ChartNoAxesCombined size={17} />
            Compare the evidence
          </span>
          <i>↓</i>
          <span>
            <Bookmark size={17} />
            Build your shortlist
          </span>
          <i>↓</i>
          <span>
            <FilePenLine size={17} />
            Record your perspective
          </span>
        </div>
      </section>
      <div className="landing-cards">
        {[
          {
            n: "01",
            title: "Find the right evidence",
            text: "Combine age, position, club and performance filters. Open the underlying player profile to understand the sample.",
            href: "/players",
            label: "Explore player discovery",
          },
          {
            n: "02",
            title: "Read the collective",
            text: "Explore club form, home-and-away results, historical squads and competition context. Compare clubs using the same season and source.",
            href: "/clubs",
            label: "Explore club intelligence",
          },
          {
            n: "03",
            title: "Keep your judgment close",
            text: "Create private watchlists and structured reports. Revisit the evidence and preserve each report revision.",
            href: "/reports",
            label: "Open scouting reports",
          },
        ].map((c) => (
          <section className="panel" key={c.n}>
            <span className="step-marker">{c.n}</span>
            <h2>{c.title}</h2>
            <p>{c.text}</p>
            <Link href={c.href} className="text-link">
              {c.label}
              <ArrowUpRight size={14} />
            </Link>
          </section>
        ))}
      </div>
      <section className="landing-cta panel">
        <div>
          <p className="eyebrow">START WITH A CLEAR QUESTION</p>
          <h2>What would make your next shortlist better?</h2>
          <p>
            A focused beta for scouts and analysts who work with licensed data
            and value a transparent process.
          </p>
        </div>
        <Link className="button" href="/onboarding">
          Get oriented <ArrowRight size={15} />
        </Link>
      </section>
      <p className="landing-fineprint">
        <Link href="/data-notes">Demonstration data & attribution</Link>
        <Link href="/privacy">Privacy overview</Link>
        <Link href="/beta-terms">Beta use</Link>
        <Link href="/feedback">Share feedback</Link>
      </p>
    </>
  );
}
