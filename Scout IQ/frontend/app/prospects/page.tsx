"use client";

import { useState } from "react";
import Link from "next/link";
import { RequireAuth } from "../../components/auth";
import { useResource } from "../../components/use-resource";
import { api, queryString } from "../../lib/api";
import "../archive/archive.css";

type Prospect = {
  id: number; name: string; position: string | null; observed_club: string | null;
  age: number | null; age_as_of: string | null; catalogue_player_id: number | null;
};
type ProspectList = { items: Prospect[]; total_pages: number };
const empty: Prospect = { id: 0, name: "", position: null, observed_club: null, age: null,
  age_as_of: null, catalogue_player_id: null };

function Workspace() {
  const [form, setForm] = useState<Prospect>(empty);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<Prospect>();
  const [busy, setBusy] = useState(false);
  const list = useResource<ProspectList>("/prospects" + queryString({ q: search, page }));
  const field = (key: keyof Prospect, value: string | number | null) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <div className="archive-page">
      <header><h1>Private prospects</h1><p>Record players you’ve observed and write reports from their profiles.</p></header>
      <section className="archive-card">
        <h2>{form.id ? "Edit prospect" : "Add an unlisted player"}</h2>
        <form onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true); setError(""); setSaved(undefined);
          try {
            const { id, name, position, observed_club, age, age_as_of, catalogue_player_id } = form;
            const prospect = await api<Prospect>(id ? `/prospects/${id}` : "/prospects", {
              method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, position, observed_club, age, age_as_of, catalogue_player_id }),
            });
            setSaved(prospect); setForm(empty); list.reload();
          } catch (e) { setError((e as Error).message); }
          finally { setBusy(false); }
        }}>
          <div className="archive-fields">
            <label>Name<input required maxLength={100} value={form.name} onChange={(e) => field("name", e.target.value)} /></label>
            <label>Position<input maxLength={30} value={form.position ?? ""} onChange={(e) => field("position", e.target.value)} /></label>
            <label>Observed club<input maxLength={100} value={form.observed_club ?? ""} onChange={(e) => field("observed_club", e.target.value)} /></label>
            <label>Observed age<input type="number" min={1} max={100} required={!!form.age_as_of} value={form.age ?? ""} onChange={(e) => field("age", e.target.value ? e.target.valueAsNumber : null)} /></label>
            <label>Age observed on<input type="date" required={form.age !== null} value={form.age_as_of ?? ""} onChange={(e) => field("age_as_of", e.target.value || null)} /></label>
            <label>Catalogue player ID (optional)<input type="number" min={1} value={form.catalogue_player_id ?? ""} onChange={(e) => field("catalogue_player_id", e.target.value ? e.target.valueAsNumber : null)} /></label>
          </div>
          <p>Only add a catalogue ID from a profile you have verified. <Link href="/players">Browse catalogue</Link></p>
          <div className="archive-actions">
            <button disabled={busy || !form.name.trim()}>{busy ? "Saving…" : "Save prospect"}</button>
            {!!form.id && <button type="button" onClick={() => setForm(empty)}>Cancel edit</button>}
          </div>
        </form>
        {error && <p role="alert">{error}</p>}
        {saved && <p role="status">{saved.name} saved. <Link href={`/reports/new?prospect=${saved.id}`}>Write a report</Link></p>}
      </section>
      <section className="archive-card">
        <h2>Your prospects</h2>
        <form className="archive-actions" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(text.trim()); }}>
          <label>Search by name<input type="search" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <button>Search</button>
        </form>
        {list.loading && <p role="status">Loading prospects…</p>}
        {list.error && <p role="alert">{list.error}</p>}
        {list.data?.items.length === 0 && <p>No prospects found.</p>}
        {!!list.data?.items.length && <div className="archive-table"><table>
          <thead><tr><th scope="col">Player</th><th scope="col">Position</th><th scope="col">Club observed</th><th scope="col">Actions</th></tr></thead>
          <tbody>{list.data.items.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.position || "Unknown"}</td>
            <td>{p.observed_club || "Unknown"}</td><td className="archive-actions">
              <button type="button" onClick={() => { setForm(p); setSaved(undefined); setError(""); }}>Edit {p.name}</button>
              <Link href={`/reports/new?prospect=${p.id}`}>Write a report</Link>
            </td></tr>)}</tbody>
        </table></div>}
        {(list.data?.total_pages ?? 0) > 1 && <div className="archive-actions">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous page</button>
          <span>Page {page} of {list.data?.total_pages}</span>
          <button disabled={page >= (list.data?.total_pages ?? 0)} onClick={() => setPage(page + 1)}>Next page</button>
        </div>}
      </section>
    </div>
  );
}

export default function ProspectsPage() { return <RequireAuth><Workspace /></RequireAuth>; }
