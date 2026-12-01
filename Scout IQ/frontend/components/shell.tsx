"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Compass,
  LayoutDashboard,
  GitCompareArrows,
  Bookmark,
  FileText,
  Menu,
  Search,
  ShieldCheck,
  Building2,
  X,
  Clapperboard,
  Shapes,
} from "lucide-react";
import { AuthStatus, HeaderAccount, useAuth } from "./auth";
import { MotionControl } from "./motion";
const links = [
  { href: "/", name: "Overview", icon: LayoutDashboard },
  { href: "/players", name: "Player database", icon: Search },
  { href: "/compare", name: "Compare players", icon: GitCompareArrows },
  { href: "/clubs", name: "Club intelligence", icon: Building2 },
  { href: "/video", name: "Match studio", icon: Clapperboard },
  { href: "/board", name: "Tactical board", icon: Shapes },
  { href: "/archive", name: "Historical archive", icon: Compass },
  { href: "/methodology", name: "Methodology", icon: BookOpen },
];
export function Shell({
  children,
  datasetLabel,
  apiConnected = true,
}: {
  children: React.ReactNode;
  datasetLabel?: string;
  apiConnected?: boolean;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const current =
    (path.startsWith("/clubs")
      ? "Club intelligence"
      : links.find((link) => link.href === path)?.name) || "Scouting workspace";
  const { user } = useAuth();
  const workspaceLinks = user
    ? [
        ...links.slice(0, 4),
        { href: "/watchlists", name: "My watchlists", icon: Bookmark },
        { href: "/reports", name: "My reports", icon: FileText },
        { href: "/prospects", name: "Private prospects", icon: Compass },
        { href: "/feedback", name: "Beta feedback", icon: BookOpen },
        ...links.slice(4),
      ]
    : links;
  const navigation =
    user?.role === "admin"
      ? [
          ...workspaceLinks,
          { href: "/admin", name: "Administration", icon: ShieldCheck },
        ]
      : workspaceLinks;
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {open && (
        <button
          className="nav-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        id="primary-navigation"
        className={`sidebar ${open ? "is-open" : ""}`}
      >
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark">
            <Compass size={25} strokeWidth={1.6} />
          </span>
          <span>
            Scout<span className="brand-iq">IQ</span>
            <small>THE SCOUTING WORKSPACE</small>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="status-dot" /> {datasetLabel || "Scouting workspace"}
        </div>
        <p className="nav-caption">DISCOVER & EVALUATE</p>
        <nav aria-label="Main navigation">
          {navigation.map(({ href, name, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-item ${path === href || (href === "/clubs" && path.startsWith("/clubs/")) ? "active" : ""}`}
              aria-current={
                path === href ||
                (href === "/clubs" && path.startsWith("/clubs/"))
                  ? "page"
                  : undefined
              }
              onClick={() => setOpen(false)}
            >
              <Icon size={19} />
              <span>{name}</span>
              {path === href && <ChevronRight size={15} />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-note">
          <span className="eyebrow">A BETTER VIEW OF THE GAME</span>
          <h3>Context before conclusions.</h3>
          <p>Bring the numbers and your scouting judgment together.</p>
          <Link href="/methodology" onClick={() => setOpen(false)}>
            How we calculate <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="sidebar-footer">
          <AuthStatus />
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-controls="primary-navigation"
              aria-expanded={open}
              aria-label={open ? "Close navigation" : "Open navigation"}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{current}</strong>
          </div>
          <Link className="topbar-search" href="/players">
            <Search size={16} />
            <span>Explore players</span>
            <ArrowUpRight size={14} />
          </Link>
          <HeaderAccount />
          <MotionControl />
        </header>
        <main id="main" className="main-content">
          {!apiConnected && (
            <aside className="staging-notice" role="status">
              <strong>Staging preview · data service setup pending</strong>
              <p>
                The interface is ready for review. Accounts, player data and
                saved scouting work will be available after the backend is
                connected.
              </p>
            </aside>
          )}
          <div className="page-enter" key={path}>
            {children}
          </div>
        </main>
        <footer className="page-footer">
          <span>SCOUTIQ · THE SCOUTING WORKSPACE</span>
          <span>
            <Link href="/welcome">About ScoutIQ</Link> ·{" "}
            <Link href="/privacy">Privacy</Link> ·{" "}
            <Link href="/beta-terms">Beta use</Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
