export const filterFields = [
  "name",
  "position",
  "club",
  "min_age",
  "max_age",
  "min_goals",
  "max_goals",
  "min_assists",
  "max_assists",
  "min_minutes",
  "max_minutes",
] as const;
export const sortableFields = [
  "name",
  "age",
  "goals",
  "assists",
  "minutes_played",
] as const;
export function discoveryQuery(
  values: Record<string, string>,
  page = 1,
  size = 20,
  sort = "name",
  order = "asc",
) {
  const query = new URLSearchParams();
  for (const key of filterFields) {
    const value = values[key]?.trim();
    if (!value) continue;
    if (key.startsWith("min_") || key.startsWith("max_")) {
      if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)))
        throw new Error("Ranges must contain whole, non-negative numbers.");
    }
    query.set(key, value);
  }
  for (const field of ["age", "goals", "assists", "minutes"]) {
    const low = query.get(`min_${field}`),
      high = query.get(`max_${field}`);
    if (low !== null && high !== null && Number(low) > Number(high))
      throw new Error(`Minimum ${field} cannot exceed the maximum.`);
  }
  query.set(
    "sort_by",
    sortableFields.includes(sort as (typeof sortableFields)[number])
      ? sort
      : "name",
  );
  query.set("order", order === "desc" ? "desc" : "asc");
  query.set("page", String(Number.isSafeInteger(page) && page > 0 ? page : 1));
  query.set(
    "page_size",
    [10, 20, 50, 100].includes(size) ? String(size) : "20",
  );
  return query.toString();
}
