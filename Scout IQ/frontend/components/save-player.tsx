"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "./auth";
import { useResource } from "./use-resource";
import { api } from "../lib/api";
import type { WatchlistPage } from "../lib/workflows";
export function SavePlayer({ id }: { id: string }) {
  const { user } = useAuth(),
    lists = useResource<WatchlistPage>(
      user ? "/watchlists?page_size=100" : null,
    ),
    [selected, setSelected] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!user)
    return (
      <p className="field-help">
        <Link className="text-link" href={`/login?next=/players/${id}`}>
          Sign in to save this player to a private watchlist.
        </Link>
      </p>
    );
  return (
    <div className="profile-save">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!selected) return;
          setBusy(true);
          setMessage("");
          setError("");
          try {
            await api(`/watchlists/${selected}/players`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ player_id: Number(id) }),
            });
            setMessage("Player saved to your watchlist.");
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="sr-only" htmlFor="save-watchlist">
          Save player to watchlist
        </label>
        <select
          id="save-watchlist"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="">Choose a private watchlist</option>
          {lists.data?.watchlists.map((w) => (
            <option value={w.id} key={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <button className="button secondary" disabled={busy || !selected}>
          Save player
        </button>
        <Link className="text-link" href="/watchlists">
          Manage lists
        </Link>
      </form>
      {lists.error && <p className="form-error">{lists.error}</p>}
      {message && (
        <p role="status" className="success-message">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
