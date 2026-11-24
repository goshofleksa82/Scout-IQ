"use client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
  Legend,
} from "recharts";
import type { ClubMatch, ClubProfile } from "../lib/clubs";
import { useContext } from "react";
const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value));
export function ClubPointsChart({ matches }: { matches: ClubMatch[] }) {
  return (
    <div
      className="club-points-chart"
      role="img"
      aria-label="Cumulative points from recorded results. Exact results follow in a table."
    >
      <ResponsiveContainer width="100%" height={270}>
        <AreaChart
          data={matches.map((m) => ({ ...m, date: shortDate(m.kickoff_at) }))}
          margin={{ top: 20, left: -20, right: 14, bottom: 0 }}
        >
          <defs>
            <linearGradient id="clubPointsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7c9d49" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#7c9d49" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e9ede5" />
          <XAxis
            dataKey="date"
            minTickGap={45}
            tick={{ fontSize: 10, fill: "#62735f" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "#62735f" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #e3e8e1",
              fontSize: 11,
            }}
          />
          <Area
            dataKey="cumulative_points"
            name="Recorded points"
            type="linear"
            stroke="#477346"
            strokeWidth={2.5}
            fill="url(#clubPointsFill)"
            isAnimationActive={false}
            connectNulls={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function ClubRateChart({ profiles }: { profiles: ClubProfile[] }) {
  const data = profiles.map((p) => ({
    name: p.club.name,
    "Goals / match": p.summary.goals_per_game,
    "Conceded / match": p.summary.conceded_per_game,
  }));
  return (
    <div
      className="club-rate-chart"
      role="img"
      aria-label="Goals scored and conceded per recorded match. Exact values appear in the comparison table."
    >
      <ResponsiveContainer
        width="100%"
        height={Math.max(240, profiles.length * 95)}
      >
        <BarChart
          data={data}
          layout="vertical"
          margin={{ left: 0, right: 20, top: 10, bottom: 10 }}
        >
          <CartesianGrid horizontal={false} stroke="#e9ede5" />
          <XAxis type="number" tick={{ fontSize: 10 }} axisLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={105}
            tick={{ fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={{ borderRadius: 10, fontSize: 11 }} />
          <Legend wrapperStyle={{ fontSize: 10 }} />
          <Bar
            dataKey="Goals / match"
            fill="#315d43"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Conceded / match"
            fill="#b99c60"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
