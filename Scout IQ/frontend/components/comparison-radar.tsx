"use client";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { metricLabels } from "../lib/analytics";
export const comparisonColors = ["#285c3d", "#9b7135", "#5a73a2", "#996679"];
function AxisTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const label = String(payload?.value || "");
  const lines = label.includes(" / ")
    ? [label.split(" / ")[0], "/ " + label.split(" / ")[1]]
    : label.endsWith(" %")
      ? [label.slice(0, -2), "%"]
      : [label];
  return (
    <text x={x} y={y} textAnchor="middle" fill="#62735f" fontSize={9}>
      {lines.map((line, index) => (
        <tspan
          key={index}
          x={x}
          dy={index === 0 ? (lines.length > 1 ? -3 : 3) : 11}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}
export function ComparisonRadar({
  rows,
  names,
}: {
  rows: Record<string, unknown>[];
  names: string[];
}) {
  return (
    <div
      className="radar-frame"
      role="img"
      aria-label="Peer percentile radar. Every axis runs from 0 to 100. Exact values appear in the comparison table."
    >
      <ResponsiveContainer width="100%" height={360}>
        <RadarChart
          data={rows.map((row) => ({
            ...row,
            label: metricLabels[String(row.metric)],
          }))}
          outerRadius="65%"
        >
          <PolarGrid stroke="#dfe6d5" />
          <PolarAngleAxis dataKey="label" tick={<AxisTick />} />
          <PolarRadiusAxis
            type="number"
            angle={90}
            domain={[0, 100]}
            allowDataOverflow
            tickCount={5}
            tick={{ fontSize: 8 }}
          />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 10, paddingTop: 15 }} />
          {names.map((name, index) => (
            <Radar
              key={index}
              dataKey={`player${index}`}
              name={name}
              stroke={comparisonColors[index]}
              fill={comparisonColors[index]}
              fillOpacity={0.09}
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
