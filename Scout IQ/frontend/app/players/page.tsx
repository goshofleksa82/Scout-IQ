"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useResource } from "../../components/use-resource";
import {
  ErrorState,
  Initials,
  Loading,
  EmptyState,
  formatNumber,
} from "../../components/ui";
import type { PlayerPage } from "../../lib/api";
import {
  discoveryQuery,
  filterFields,
  sortableFields,
} from "../../lib/discovery";

const labels: Record<string, string> = {
  name: "Player name",
  club: "Club",
  position: "Position",
  age: "Age",
  goals: "Goals",
  assists: "Assists",
  minutes: "Minutes played",
};
function Database() {
  const params = useSearchParams(),
    router = useRouter();
  const raw = params.toString();
  const [filters, setFilters] = useState<Record<string, string>>({}),
    [expanded, setExpanded] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const q = new URLSearchParams(raw);
    setFilters(
      Object.fromEntries(filterFields.map((k) => [k, q.get(k) || ""])),
    );
  }, [raw]);
  const page = Number(params.get("page") || 1),
    size = Number(params.get("page_size") || 20),
    sort = params.get("sort_by") || "name",
    order = params.get("order") || "asc";
  let query = "",
    invalid = "";
  try {
    query = discoveryQuery(
      Object.fromEntries(params.entries()),
      page,
      size,
      sort,
      order,
    );
  } catch (e) {
    invalid = (e as Error).message;
  }
  const resource = useResource<PlayerPage>(
      invalid ? null : `/players/search?${query}`,
    ),
    data = resource.data;
  const navigate = (
    values = filters,
    p = 1,
    s = size,
    field = sort,
    direction = order,
  ) => {
    try {
      router.push(`/players?${discoveryQuery(values, p, s, field, direction)}`);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const sortColumn = (field: string) =>
    navigate(
      Object.fromEntries(params.entries()),
      1,
      size,
      field,
      sort === field && order === "asc" ? "desc" : "asc",
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">FIND YOUR NEXT PERSPECTIVE</p>
          <h1>Player database</h1>
          <p className="lead">
            Follow the evidence. Discover the players who fit your brief.
          </p>
        </div>
        <span className="section-tag">
          {data ? `${formatNumber(data.total)} players` : "Player discovery"}
        </span>
      </div>
      <form
        className="discovery-form panel"
        onSubmit={(e) => {
          e.preventDefault();
          navigate();
        }}
      >
        <div className="search-row">
          <label className="player-search">
            <Search size={18} />
            <input
              aria-label="Player name"
              maxLength={100}
              placeholder="Search by player name…"
              value={filters.name || ""}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            />
          </label>
          <button className="button" type="submit">
            Search players
          </button>
          <button
            type="button"
            className="button secondary"
            aria-expanded={expanded}
            aria-controls="discovery-filters"
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal size={15} />
            Filters
          </button>
        </div>
        <div className="filter-summary">
          Search by name, or combine age, club, position and reported totals.
        </div>
        {expanded && (
          <div id="discovery-filters" className="filter-grid">
            <label>
              Club
              <input
                maxLength={100}
                placeholder="Exact club name"
                value={filters.club || ""}
                onChange={(e) =>
                  setFilters({ ...filters, club: e.target.value })
                }
              />
            </label>
            <label>
              Position
              <input
                maxLength={10}
                placeholder="e.g. ST"
                value={filters.position || ""}
                onChange={(e) =>
                  setFilters({ ...filters, position: e.target.value })
                }
              />
            </label>
            {["age", "goals", "assists", "minutes"].map((field) => (
              <fieldset key={field}>
                <legend>{labels[field]}</legend>
                <div>
                  {["min", "max"].map((bound) => (
                    <label key={bound}>
                      <span className="sr-only">
                        {bound === "min" ? "Minimum" : "Maximum"}{" "}
                        {labels[field].toLowerCase()}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder={bound === "min" ? "Min" : "Max"}
                        value={filters[`${bound}_${field}`] || ""}
                        onChange={(e) =>
                          setFilters({
                            ...filters,
                            [`${bound}_${field}`]: e.target.value,
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
        {(error || invalid) && (
          <p role="alert" className="form-error">
            {error || invalid}
          </p>
        )}
        {filterFields.some((k) => params.has(k)) && (
          <button
            type="button"
            className="clear-filters"
            onClick={() => {
              setFilters({});
              setError("");
              router.push("/players");
            }}
          >
            Clear all filters
          </button>
        )}
      </form>
      <div className="database-toolbar">
        <p aria-live="polite">
          {data
            ? `${data.total} matching player${data.total === 1 ? "" : "s"}`
            : "Finding player records…"}
        </p>
        <label>
          Sort by
          <select
            aria-label="Sort players"
            value={`${sort}:${order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(":");
              navigate(Object.fromEntries(params.entries()), 1, size, s, o);
            }}
          >
            {sortableFields.flatMap((field) =>
              ["asc", "desc"].map((dir) => (
                <option key={field + dir} value={`${field}:${dir}`}>
                  {labels[field] || "Minutes played"} ·{" "}
                  {dir === "asc" ? "ascending" : "descending"}
                </option>
              )),
            )}
          </select>
        </label>
      </div>
      {resource.loading ? (
        <Loading label="Searching player records…" />
      ) : resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : !invalid && data?.players.length === 0 ? (
        <EmptyState title="No players match this search.">
          Try a wider age range, a different position, or clear your filters.
        </EmptyState>
      ) : (
        data && (
          <div className="player-table-panel">
            <div
              className="table-scroll"
              role="region"
              aria-label="Player search results"
              tabIndex={0}
            >
              <table className="data-table player-table">
                <thead>
                  <tr>
                    {[
                      ["name", "Player"],
                      ["age", "Age"],
                      ["position", "Position"],
                      ["club", "Club"],
                      ["goals", "Goals"],
                      ["assists", "Assists"],
                      ["minutes_played", "Minutes"],
                    ].map(([key, label]) => (
                      <th
                        key={key}
                        aria-sort={
                          sort === key
                            ? order === "asc"
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                      >
                        {sortableFields.includes(
                          key as (typeof sortableFields)[number],
                        ) ? (
                          <button onClick={() => sortColumn(key)}>
                            {label}
                            {sort === key &&
                              (order === "asc" ? (
                                <ArrowUp size={12} />
                              ) : (
                                <ArrowDown size={12} />
                              ))}
                          </button>
                        ) : (
                          label
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.players.map((player) => (
                    <tr key={player.id}>
                      <td>
                        <Link
                          href={`/players/${player.id}`}
                          className="table-player"
                        >
                          <Initials name={player.name} />
                          <span>
                            <strong>{player.name}</strong>
                            <small>
                              View player profile <ChevronRight size={11} />
                            </small>
                          </span>
                        </Link>
                      </td>
                      <td>{player.age}</td>
                      <td>
                        <span className="position-badge">
                          {player.position}
                        </span>
                      </td>
                      <td>{player.club}</td>
                      <td>{formatNumber(player.goals)}</td>
                      <td>{formatNumber(player.assists)}</td>
                      <td>{formatNumber(player.minutes_played)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="table-note">
              These are reported player totals. Open a profile for season and
              match-derived evidence.
            </p>
          </div>
        )
      )}
      {data && (
        <nav className="pagination" aria-label="Player result pages">
          <label>
            Rows per page
            <select
              aria-label="Rows per page"
              value={size}
              onChange={(e) =>
                navigate(
                  Object.fromEntries(params.entries()),
                  1,
                  Number(e.target.value),
                )
              }
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span>
            Page {data.page} of {Math.max(1, data.total_pages)}
          </span>
          <div>
            <button
              className="button secondary"
              aria-label="Previous page"
              disabled={!data.has_previous}
              onClick={() =>
                navigate(Object.fromEntries(params.entries()), data.page - 1)
              }
            >
              <ChevronLeft size={15} />
            </button>
            <button
              className="button secondary"
              aria-label="Next page"
              disabled={!data.has_next}
              onClick={() =>
                navigate(Object.fromEntries(params.entries()), data.page + 1)
              }
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
export default function Players() {
  return (
    <Suspense fallback={<Loading />}>
      <Database />
    </Suspense>
  );
}
