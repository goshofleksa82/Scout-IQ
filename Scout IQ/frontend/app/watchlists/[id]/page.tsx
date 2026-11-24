"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { RequireAuth } from "../../../components/auth";
import { useResource } from "../../../components/use-resource";
import {
  EmptyState,
  ErrorState,
  Initials,
  Loading,
} from "../../../components/ui";
import { api, queryString, type PlayerPage } from "../../../lib/api";
import { watchlistValues, type Watchlist } from "../../../lib/workflows";
function Workspace() {
  const { id } = useParams<{ id: string }>(),
    router = useRouter(),
    [page, setPage] = useState(1),
    list = useResource<Watchlist>(`/watchlists/${id}`),
    members = useResource<PlayerPage>(
      list.data ? `/watchlists/${id}/players?page=${page}` : null,
    );
  const [term, setTerm] = useState(""),
    [search, setSearch] = useState(""),
    [name, setName] = useState(""),
    [description, setDescription] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const results = useResource<PlayerPage>(
    list.data
      ? `/players/search${queryString({ name: search, page_size: 10, sort_by: "name" })}`
      : null,
  );
  useEffect(() => {
    if (list.data) {
      setName(list.data.name);
      setDescription(list.data.description);
    }
  }, [list.data]);
  const mutate = async (path: string, method: string, body?: unknown) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api(path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      members.reload();
      list.reload();
      setNotice("Watchlist saved.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (list.loading) return <Loading />;
  if (list.error)
    return <ErrorState message={list.error} retry={list.reload} />;
  if (!list.data) return null;
  return (
    <>
      <Link href="/watchlists" className="text-link">
        ← My watchlists
      </Link>
      <div className="page-heading workflow-heading">
        <div>
          <p className="eyebrow">YOUR PRIVATE SHORTLIST</p>
          <h1>{list.data.name}</h1>
          <p className="lead">
            {list.data.description ||
              "Keep the players who fit your brief in view."}
          </p>
        </div>
        <span className="section-tag">Private to your account</span>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="success-message">
          {notice}
        </p>
      )}
      <div className="workflow-grid">
        <section>
          <div className="section-heading">
            <h2>Saved players</h2>
            <span className="muted">{members.data?.total ?? "—"} saved</span>
          </div>
          {members.loading ? (
            <Loading />
          ) : members.error ? (
            <ErrorState message={members.error} retry={members.reload} />
          ) : members.data?.players.length ? (
            <div className="panel">
              {members.data.players.map((p) => (
                <div className="saved-player" key={p.id}>
                  <Initials name={p.name} />
                  <Link href={`/players/${p.id}`}>
                    <strong>{p.name}</strong>
                    <small>
                      {p.position} · {p.club}
                    </small>
                  </Link>
                  <button
                    className="icon-button"
                    title="Remove from this watchlist"
                    aria-label={`Remove ${p.name} from watchlist`}
                    disabled={busy}
                    onClick={() =>
                      mutate(`/watchlists/${id}/players/${p.id}`, "DELETE")
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="Your shortlist starts here.">
              Find a player below and add them to this watchlist.
            </EmptyState>
          )}
          {members.data && members.data.total_pages > 1 && (
            <div className="pagination">
              <button
                className="button secondary"
                disabled={!members.data.has_previous || busy}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>
                {page} / {members.data.total_pages}
              </span>
              <button
                className="button secondary"
                disabled={!members.data.has_next || busy}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </div>
          )}
          <section className="panel add-player-panel">
            <h2>Add players</h2>
            <form
              className="search-row"
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(term.trim());
              }}
            >
              <label className="sr-only" htmlFor="watchlist-search">
                Search watchlist candidates
              </label>
              <input
                id="watchlist-search"
                maxLength={100}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search player names…"
              />
              <button className="button secondary">Find players</button>
            </form>
            {results.loading ? (
              <Loading />
            ) : results.error ? (
              <ErrorState message={results.error} retry={results.reload} />
            ) : (
              results.data?.players.map((p) => (
                <div className="candidate-player" key={p.id}>
                  <span>
                    <strong>{p.name}</strong>
                    <small>
                      {p.position} · {p.club}
                    </small>
                  </span>
                  <button
                    className="button secondary"
                    aria-label={`Add ${p.name} to watchlist`}
                    disabled={
                      busy ||
                      members.data?.players.some((row) => row.id === p.id)
                    }
                    onClick={() =>
                      mutate(`/watchlists/${id}/players`, "POST", {
                        player_id: p.id,
                      })
                    }
                  >
                    <Plus size={13} />
                    Add
                  </button>
                </div>
              ))
            )}
            {results.data?.players.length === 0 && (
              <p className="field-help">No matching players found.</p>
            )}
          </section>
        </section>
        <div>
          <section className="panel">
            <h2>Edit watchlist</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  void mutate(
                    `/watchlists/${id}`,
                    "PUT",
                    watchlistValues(name, description),
                  );
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <label>
                Watchlist name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Description
                <textarea
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <button className="button" disabled={busy}>
                Save changes
              </button>
            </form>
          </section>
          <section className="panel delete-panel">
            <h3>Delete this watchlist</h3>
            <p className="field-help">
              This removes the list and its saved links. Player records remain
              in the database.
            </p>
            {confirmDelete ? (
              <>
                <p className="form-error">
                  Delete “{list.data.name}” permanently?
                </p>
                <div className="search-row">
                  <button
                    className="button danger"
                    disabled={busy}
                    onClick={async () => {
                      if (await mutate(`/watchlists/${id}`, "DELETE"))
                        router.push("/watchlists");
                    }}
                  >
                    Confirm deletion
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <button
                className="text-danger"
                onClick={() => setConfirmDelete(true)}
              >
                Delete watchlist
              </button>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
export default function WatchlistDetail() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
