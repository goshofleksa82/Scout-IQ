"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, BookmarkPlus } from "lucide-react";
import { RequireAuth } from "../../components/auth";
import { useResource } from "../../components/use-resource";
import { EmptyState, ErrorState, Loading } from "../../components/ui";
import { api } from "../../lib/api";
import { displayDate } from "../../lib/analytics";
import {
  watchlistValues,
  type Watchlist,
  type WatchlistPage,
} from "../../lib/workflows";
import { recordFeature } from "../../lib/product";
function Workspace() {
  const router = useRouter(),
    [page, setPage] = useState(1),
    lists = useResource<WatchlistPage>(`/watchlists?page=${page}`),
    [name, setName] = useState(""),
    [description, setDescription] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api<Watchlist>("/watchlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(watchlistValues(name, description)),
      });
      void recordFeature("watchlist_created");
      router.push(`/watchlists/${data.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">KEEP YOUR NEXT DISCOVERY CLOSE</p>
          <h1>My watchlists</h1>
          <p className="lead">
            Private shortlists for your scouting briefs, recruitment ideas and
            follow-up work.
          </p>
        </div>
        <BookmarkPlus size={25} />
      </div>
      <div className="workflow-grid">
        <section>
          {lists.loading ? (
            <Loading />
          ) : lists.error ? (
            <ErrorState message={lists.error} retry={lists.reload} />
          ) : lists.data?.watchlists.length ? (
            <>
              <div className="watchlist-cards">
                {lists.data.watchlists.map((row) => (
                  <Link
                    key={row.id}
                    href={`/watchlists/${row.id}`}
                    className="panel watchlist-card"
                  >
                    <span className="eyebrow">PRIVATE WATCHLIST</span>
                    <h2>
                      {row.name}
                      <ArrowUpRight size={18} />
                    </h2>
                    <p>
                      {row.description || "Ready for your next scouting brief."}
                    </p>
                    <div>
                      <span>{row.player_count} players</span>
                      <span>Updated {displayDate(row.updated_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="pagination">
                <button
                  className="button secondary"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {lists.data.total_pages}
                </span>
                <button
                  className="button secondary"
                  disabled={page >= lists.data.total_pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            </>
          ) : (
            <EmptyState title="Make room for your next discovery.">
              Create your first private watchlist, then add players from the
              database.
            </EmptyState>
          )}
        </section>
        <section className="panel">
          <h2>Create a watchlist</h2>
          <p className="field-help">Only your account can access this list.</p>
          <form onSubmit={create}>
            <label>
              Watchlist name
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Summer recruitment"
              />
            </label>
            <label>
              Description
              <textarea
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="The brief behind this shortlist…"
              />
            </label>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy ? "Creating…" : "Create watchlist"}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
export default function Watchlists() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
