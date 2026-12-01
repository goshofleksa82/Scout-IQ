"use client";

import { useRef, type PointerEvent } from "react";
import { formatTime, playbackEnd } from "../../lib/video-project.mjs";

const REM = 0.42;
type Code = { label: string; color: string };
type Ev = { id: string; category: string; time: number; start: number; end: number | null; side: string; outcome: string };

/**
 * Multi-lane timeline: one lane per code in use, clip bars from start to end, a tick at the tagged moment.
 * Zoom keeps a window around the playhead.
 */
export function Timeline({ codes, events, duration, time, zoom, selected, onSeek, onSelect }: {
  codes: Code[]; events: Ev[]; duration: number; time: number; zoom: number; selected: string;
  onSeek: (t: number) => void; onSelect: (id: string) => void;
}) {
  const scrub = useRef(false);
  const lanes = codes.filter((c) => events.some((e) => e.category === c.label));
  const span = duration / zoom;
  const from = Math.max(0, Math.min(duration - span, time - span / 2));
  const x = (t: number) => ((t - from) / span) * 100;
  const laneH = 7, top = 6, height = top + Math.max(1, lanes.length) * laneH + 2;
  const ticks = Array.from({ length: 11 }, (_, i) => from + (span * i) / 10);

  const toTime = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(duration, from + ((e.clientX - r.left) / r.width) * span));
  };

  if (!duration) return null;
  return (
    <div className="vt-wrap">
      <svg className="vt" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" role="slider" aria-label="Timeline"
        aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(time)} aria-valuetext={formatTime(time)} tabIndex={-1}
        style={{ height: `${height * REM}rem` }}
        onPointerDown={(e) => { if ((e.target as Element).getAttribute("data-id")) return; scrub.current = true; e.currentTarget.setPointerCapture(e.pointerId); onSeek(toTime(e)); }}
        onPointerMove={(e) => { if (scrub.current) onSeek(toTime(e)); }}
        onPointerUp={() => { scrub.current = false; }}>
        <rect x="0" y="0" width="100" height={height} fill="#0e1824" />
        {ticks.map((t, i) => <g key={i}>
          <line x1={x(t)} x2={x(t)} y1="0" y2={height} stroke="#2b4157" strokeWidth=".08" />
        </g>)}
        {lanes.map((c, i) => <g key={c.label}>
          <rect x="0" y={top + i * laneH} width="100" height={laneH} fill={i % 2 ? "#13212f" : "#162636"} />
          {events.filter((e) => e.category === c.label).map((e) => {
            const s = x(e.start), en = x(playbackEnd(e, 1));
            if (en < 0 || s > 100) return null;
            const y = top + i * laneH + 1.2;
            return <g key={e.id}>
              <rect data-id={e.id} x={s} y={y} width={Math.max(.35, en - s)} height={laneH - 2.4} rx=".3"
                fill={c.color} opacity={e.id === selected ? 1 : .7} stroke={e.id === selected ? "#fff" : "none"} strokeWidth=".15"
                style={{ cursor: "pointer" }} onPointerDown={(ev) => { ev.stopPropagation(); onSelect(e.id); }}>
                <title>{`${c.label} · ${formatTime(e.time)}${e.outcome ? ` · ${e.outcome}` : ""}`}</title>
              </rect>
              <line x1={x(e.time)} x2={x(e.time)} y1={y} y2={y + laneH - 2.4} stroke="#0e1824" strokeWidth=".18" pointerEvents="none" />
              {e.side && <rect x={s} y={y + laneH - 3} width={Math.max(.35, en - s)} height=".6" fill={e.side === "home" ? "#ffffff" : "#000000"} opacity=".55" pointerEvents="none" />}
            </g>;
          })}
        </g>)}
        <line x1={x(time)} x2={x(time)} y1="0" y2={height} stroke="#ffd67c" strokeWidth=".25" pointerEvents="none" />
      </svg>
      {lanes.map((c, i) => <span key={c.label} className="vt-lane" aria-hidden style={{ top: `${(top + i * laneH) * REM}rem`, height: `${laneH * REM}rem`, borderColor: c.color }}>{c.label}</span>)}
      <div className="vt-labels" aria-hidden>
        <span>{formatTime(from)}</span>
        {!lanes.length && <span>Tagged clips appear here</span>}
        <span>{formatTime(from + span)}</span>
      </div>
    </div>
  );
}
