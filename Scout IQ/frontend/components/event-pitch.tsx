"use client";

import { useId } from "react";

export type PitchPoint = {
  x: number;
  y: number;
  label?: string;
};

export type PitchPass = PitchPoint & {
  endX: number;
  endY: number;
};

export type PitchHeatmap = {
  columns: number;
  rows: number;
  counts: readonly number[];
};

type Props = {
  title: string;
  description?: string;
  points?: readonly PitchPoint[];
  passes?: readonly PitchPass[];
  heatmap?: PitchHeatmap | null;
  className?: string;
};

const WIDTH = 105;
const HEIGHT = 68;
const surface = "#102333";
const marking = "#a7bdc8";
const pointColor = "#ffd67c";
const passColor = "#8fd7ff";
const heatColor = "#46bafb";

function inRange(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

function validPoint(point: PitchPoint) {
  return inRange(point.x) && inRange(point.y);
}

function saneGrid(columns: number, rows: number) {
  return Number.isInteger(columns) && columns >= 1 && columns <= 100 &&
    Number.isInteger(rows) && rows >= 1 && rows <= 100;
}

/** Bin valid origins. Both right and bottom touchlines belong to the last cell. */
export function binPitchPoints(
  points: readonly PitchPoint[],
  columns = 12,
  rows = 8,
): PitchHeatmap {
  if (!saneGrid(columns, rows)) {
    throw new RangeError("Pitch grid dimensions must be integers between 1 and 100.");
  }
  const counts = new Array<number>(columns * rows).fill(0);
  for (const point of points) {
    if (!validPoint(point)) continue;
    const column = Math.min(columns - 1, Math.floor(point.x * columns / 100));
    const row = Math.min(rows - 1, Math.floor(point.y * rows / 100));
    counts[row * columns + column] += 1;
  }
  return { columns, rows, counts };
}

function validHeatmap(grid?: PitchHeatmap | null): grid is PitchHeatmap {
  return Boolean(grid && saneGrid(grid.columns, grid.rows) &&
    grid.counts.length === grid.columns * grid.rows &&
    grid.counts.every((value) => Number.isSafeInteger(value) && value >= 0));
}

function pitchX(x: number) { return x * WIDTH / 100; }
function pitchY(y: number) { return y * HEIGHT / 100; }

function PitchMarkings() {
  return (
    <g fill="none" stroke={marking} strokeWidth="0.38" aria-hidden="true">
      <rect x="0" y="0" width={WIDTH} height={HEIGHT} />
      <path d="M52.5 0v68 M0 13.84h16.5v40.32H0 M105 13.84H88.5v40.32H105
               M0 24.84h5.5v18.32H0 M105 24.84h-5.5v18.32h5.5
               M16.5 26.69a9.15 9.15 0 0 1 0 14.62
               M88.5 26.69a9.15 9.15 0 0 0 0 14.62" />
      <circle cx="52.5" cy="34" r="9.15" />
      <g fill={marking} stroke="none">
        <circle cx="52.5" cy="34" r=".55" />
        <circle cx="11" cy="34" r=".55" />
        <circle cx="94" cy="34" r=".55" />
      </g>
    </g>
  );
}

/** A schematic pitch, with the acting team's attacking goal on the right. */
export function EventPitch({ title, description, points = [], passes = [], heatmap, className }: Props) {
  const instance = useId();
  const validPoints = points.filter(validPoint);
  const validPasses = passes.filter((p) => validPoint(p) && inRange(p.endX) && inRange(p.endY));
  const dropped = points.length + passes.length - validPoints.length - validPasses.length;
  const grid = validHeatmap(heatmap) ? heatmap : null;
  const max = grid ? grid.counts.reduce((a, b) => Math.max(a, b), 0) : 0;
  const mapped = grid ? grid.counts.reduce((a, b) => a + b, 0) : 0;
  const peak = grid && max ? grid.counts.indexOf(max) : -1;
  const peakCount = grid && max ? grid.counts.filter((n) => n === max).length : 0;
  const hasMarks = Boolean(validPoints.length || validPasses.length || max);
  const summary = [
    "Attack runs left to right.",
    validPoints.length ? `${validPoints.length} event location${validPoints.length === 1 ? "" : "s"}.` : "",
    validPasses.length ? `${validPasses.length} ${validPasses.length === 1 ? "pass" : "passes"}. Each dot marks a pass destination.` : "",
    grid ? `${mapped} events in a ${grid.columns} by ${grid.rows} grid. Brighter cells contain more events.` : "",
    grid && peak >= 0 ? `Maximum ${max} in ${peakCount} cell${peakCount === 1 ? "" : "s"}, including column ${peak % grid.columns + 1}, row ${Math.floor(peak / grid.columns) + 1} from the top left.` : "",
    dropped ? `${dropped} mark${dropped === 1 ? "" : "s"} omitted for missing or invalid coordinates.` : "",
    heatmap && !grid ? "Heatmap data is invalid." : "",
    !hasMarks ? "No mapped events in this selection." : "",
  ].filter(Boolean).join(" ");

  return (
    <figure className={className} style={{ margin: 0 }}>
      <svg
        role="img" aria-labelledby={`${instance}-title ${instance}-desc`}
        viewBox="-2 -2 109 72" width="100%"
        style={{ display: "block", height: "auto", aspectRatio: "109 / 72" }}
      >
        <title id={`${instance}-title`}>{title}</title>
        <desc id={`${instance}-desc`}>{[description, summary].filter(Boolean).join(" ")}</desc>
        <rect x="-2" y="-2" width="109" height="72" rx="1.2" fill={surface} />
        {grid && max > 0 && (
          <g aria-hidden="true" fill={heatColor}>
            {grid.counts.map((count, i) => count > 0 && (
              <rect key={i} x={(i % grid.columns) * WIDTH / grid.columns}
                y={Math.floor(i / grid.columns) * HEIGHT / grid.rows}
                width={WIDTH / grid.columns} height={HEIGHT / grid.rows}
                fillOpacity={0.2 + 0.65 * count / max}>
                <title>{`Column ${i % grid.columns + 1}, row ${Math.floor(i / grid.columns) + 1}: ${count}`}</title>
              </rect>
            ))}
          </g>
        )}
        <PitchMarkings />
        <g aria-hidden="true" fill={passColor} stroke={passColor}>
          {validPasses.map((p, index) => (
            <g key={index}>
              {p.label && <title>{p.label}</title>}
              <line x1={pitchX(p.x)} y1={pitchY(p.y)} x2={pitchX(p.endX)} y2={pitchY(p.endY)}
                strokeWidth=".47" strokeOpacity=".78" />
              <circle cx={pitchX(p.endX)} cy={pitchY(p.endY)} r=".72" stroke="none" />
            </g>
          ))}
        </g>
        <g aria-hidden="true" fill={pointColor} stroke={surface} strokeWidth=".3">
          {validPoints.map((p, index) => (
            <circle key={index} cx={pitchX(p.x)} cy={pitchY(p.y)} r="1.05">
              {p.label && <title>{p.label}</title>}
            </circle>
          ))}
        </g>
      </svg>
      <figcaption style={{ fontSize: ".875rem", lineHeight: 1.5, marginTop: ".5rem" }}>
        {summary}
      </figcaption>
    </figure>
  );
}
