"use client";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { displayDate, metricValue, type Trends } from "../lib/analytics";
export function TrendChart({ data, label }: { data: Trends; label: string }) {
  return (
    <>
      <div
        className="chart-frame"
        role="img"
        aria-label={`${label}: individual appearances and weighted rolling average. A data table follows.`}
      >
        <ResponsiveContainer width="100%" height={240}>
          <LineChart
            data={data.observations}
            margin={{ top: 12, right: 12, left: -24, bottom: 5 }}
          >
            <CartesianGrid stroke="#e8ede3" vertical={false} />
            <XAxis
              dataKey="kickoff_at"
              tickFormatter={displayDate}
              tick={{ fontSize: 9, fill: "#62735f" }}
              minTickGap={45}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 9, fill: "#62735f" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              labelFormatter={(value) => displayDate(String(value))}
              formatter={(value) =>
                metricValue(value == null ? null : Number(value))
              }
            />
            <Line
              dataKey="value"
              name="Appearance"
              stroke="#acbca1"
              strokeWidth={1.5}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="rolling_average"
              name="Weighted rolling rate"
              stroke="#285c3d"
              strokeWidth={2.5}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="chart-data">
        <summary>View chart data</summary>
        <div className="table-scroll">
          <table className="data-table">
            <caption className="sr-only">{label} by appearance</caption>
            <thead>
              <tr>
                <th>Date (UTC)</th>
                <th>Minutes</th>
                <th>Appearance</th>
                <th>Rolling</th>
              </tr>
            </thead>
            <tbody>
              {data.observations.map((row) => (
                <tr key={row.match_id}>
                  <td>{displayDate(row.kickoff_at)}</td>
                  <td>{row.minutes_played}</td>
                  <td>{metricValue(row.value)}</td>
                  <td>{metricValue(row.rolling_average)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
