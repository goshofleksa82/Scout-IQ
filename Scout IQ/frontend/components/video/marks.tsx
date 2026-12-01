"use client";

import { useId } from "react";
import type { z } from "zod";
import { measure, type markSchema, type calibrationSchema } from "../../lib/video-project.mjs";

export type Mark = z.infer<typeof markSchema>;
export type Calibration = z.infer<typeof calibrationSchema>;
type Point = Mark["a"];

const label = (m: Mark, calibration: Calibration | null) => {
  const d = measure(calibration, m.a, m.b);
  return d === null ? "calibrate to measure" : `${d.toFixed(1)} m`;
};

const path = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");

/**
 * SVG overlay in a 0–100 viewBox stretched over the video.
 * `aspect` (video width / height) keeps text and spotlights undistorted;
 * `unit` is one viewBox unit in CSS pixels horizontally, used for stroke widths.
 */
export function Marks({ marks, aspect, unit, calibration, showCalibration }: {
  marks: Mark[]; aspect: number; unit: number; calibration: Calibration | null; showCalibration?: boolean;
}) {
  const uid = useId().replaceAll(":", "");
  const spots = marks.filter((m) => m.kind === "Spotlight");
  return <>
    <defs>
      {!!spots.length && <mask id={`${uid}-spot`}>
        <rect x="0" y="0" width="100" height="100" fill="white" />
        {spots.map((m) => <ellipse key={m.id} cx={m.a.x} cy={m.a.y} rx={spotR(m)} ry={spotR(m) * aspect} fill="black" />)}
      </mask>}
    </defs>
    {!!spots.length && <rect x="0" y="0" width="100" height="100" fill="#000" opacity=".45" mask={`url(#${uid}-spot)`} />}
    {marks.map((m) => {
      const sw = m.width * unit;
      const common = { stroke: m.color, strokeWidth: sw, vectorEffect: "non-scaling-stroke" as const, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
      switch (m.kind) {
        case "Rectangle": return <rect key={m.id} {...common} x={Math.min(m.a.x, m.b.x)} y={Math.min(m.a.y, m.b.y)} width={Math.abs(m.a.x - m.b.x)} height={Math.abs(m.a.y - m.b.y)} />;
        case "Circle": return <ellipse key={m.id} {...common} cx={m.a.x} cy={m.a.y} rx={Math.abs(m.a.x - m.b.x)} ry={Math.abs(m.a.y - m.b.y)} />;
        case "Freehand": return <path key={m.id} {...common} d={path(m.points.length ? m.points : [m.a, m.b])} />;
        case "Zone": return <path key={m.id} {...common} fill={m.color} fillOpacity=".22" d={path(m.points.length ? m.points : [m.a, m.b]) + "Z"} />;
        case "Spotlight": {
          const r = spotR(m);
          return <g key={m.id}>
            <ellipse {...common} cx={m.a.x} cy={m.a.y} rx={r} ry={r * aspect} />
            <ellipse {...common} strokeWidth={sw * .6} opacity=".7" cx={m.a.x} cy={m.a.y + r * aspect * .85} rx={r * 1.1} ry={r * aspect * .3} />
          </g>;
        }
        case "Text": return <g key={m.id} transform={`translate(${m.a.x} ${m.a.y}) scale(1 ${aspect})`}>
          <text x="0" y="0" fontSize={2.6 * m.width / .55} fill={m.color} stroke="#000" strokeWidth={.25} paintOrder="stroke" fontWeight="700" dominantBaseline="middle">{m.text || "Text"}</text>
        </g>;
        case "Distance": {
          const mid = { x: (m.a.x + m.b.x) / 2, y: (m.a.y + m.b.y) / 2 };
          return <g key={m.id}>
            <line {...common} x1={m.a.x} y1={m.a.y} x2={m.b.x} y2={m.b.y} strokeDasharray={`${sw * 2} ${sw * 1.5}`} />
            <circle cx={m.a.x} cy={m.a.y} r=".5" fill={m.color} /><circle cx={m.b.x} cy={m.b.y} r=".5" fill={m.color} />
            <g transform={`translate(${mid.x} ${mid.y - 2.5}) scale(1 ${aspect})`}>
              <text fontSize="2.2" fill="#fff" stroke="#000" strokeWidth=".3" paintOrder="stroke" textAnchor="middle" fontWeight="700">{label(m, calibration)}</text>
            </g>
          </g>;
        }
        default: return <g key={m.id}>
          <line {...common} x1={m.a.x} y1={m.a.y} x2={m.b.x} y2={m.b.y} strokeDasharray={m.kind === "Dashed" ? `${sw * 2.2} ${sw * 1.6}` : undefined} />
          {(m.kind === "Arrow" || m.kind === "Dashed") && <polygon points={arrowHead(m, aspect)} fill={m.color} />}
        </g>;
      }
    })}
    {showCalibration && calibration?.pairs.map((p, i) => <g key={i} stroke="#9be8b4" strokeWidth={unit * .3} vectorEffect="non-scaling-stroke">
      <line x1={p.image.x - 1.2} y1={p.image.y} x2={p.image.x + 1.2} y2={p.image.y} vectorEffect="non-scaling-stroke" />
      <line x1={p.image.x} y1={p.image.y - 1.2 * aspect} x2={p.image.x} y2={p.image.y + 1.2 * aspect} vectorEffect="non-scaling-stroke" />
      <g transform={`translate(${p.image.x + 1.2} ${p.image.y - 1}) scale(1 ${aspect})`}><text fontSize="1.8" fill="#9be8b4" stroke="none">{i + 1}</text></g>
    </g>)}
  </>;
}

/** Arrowhead polygon computed in an undistorted space, then mapped back to the stretched viewBox. */
function arrowHead(m: Mark, aspect: number) {
  const a = { x: m.a.x, y: m.a.y / aspect }, b = { x: m.b.x, y: m.b.y / aspect };
  const ang = Math.atan2(b.y - a.y, b.x - a.x), lw = m.width, s = lw * 3.2;
  const pts = [
    { x: b.x + Math.cos(ang) * lw, y: b.y + Math.sin(ang) * lw },
    { x: b.x - Math.cos(ang - .5) * s, y: b.y - Math.sin(ang - .5) * s },
    { x: b.x - Math.cos(ang + .5) * s, y: b.y - Math.sin(ang + .5) * s },
  ];
  return pts.map((p) => `${p.x},${p.y * aspect}`).join(" ");
}

function spotR(m: Mark) {
  return Math.max(1.2, Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y));
}

/** Canvas renderer used for burned-in exports. Mirrors <Marks>. */
export function drawMarks(ctx: CanvasRenderingContext2D, marks: Mark[], W: number, H: number, calibration: Calibration | null) {
  const X = (v: number) => v / 100 * W, Y = (v: number) => v / 100 * H;
  const unit = W / 100;
  const spots = marks.filter((m) => m.kind === "Spotlight");
  ctx.save();
  if (spots.length) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    for (const m of spots) { const r = spotR(m) * unit; ctx.moveTo(X(m.a.x) + r, Y(m.a.y)); ctx.ellipse(X(m.a.x), Y(m.a.y), r, r, 0, 0, Math.PI * 2, true); }
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fill("evenodd");
    ctx.restore();
  }
  for (const m of marks) {
    const lw = m.width * unit;
    ctx.strokeStyle = m.color; ctx.fillStyle = m.color; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
    const a = { x: X(m.a.x), y: Y(m.a.y) }, b = { x: X(m.b.x), y: Y(m.b.y) };
    const poly = (pts: Point[], close: boolean) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y))));
      if (close) { ctx.closePath(); ctx.globalAlpha = .22; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.stroke();
    };
    const text = (s: string, x: number, y: number, size: number, align: CanvasTextAlign = "left") => {
      ctx.font = `700 ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(2, size / 6); ctx.strokeStyle = "#000"; ctx.strokeText(s, x, y); ctx.fillText(s, x, y);
    };
    switch (m.kind) {
      case "Rectangle": ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y)); break;
      case "Circle": ctx.beginPath(); ctx.ellipse(a.x, a.y, Math.abs(a.x - b.x), Math.abs(a.y - b.y), 0, 0, Math.PI * 2); ctx.stroke(); break;
      case "Freehand": poly(m.points.length ? m.points : [m.a, m.b], false); break;
      case "Zone": poly(m.points.length ? m.points : [m.a, m.b], true); break;
      case "Spotlight": {
        const r = spotR(m) * unit;
        ctx.beginPath(); ctx.ellipse(a.x, a.y, r, r, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = .7; ctx.lineWidth = lw * .6; ctx.beginPath(); ctx.ellipse(a.x, a.y + r * .85, r * 1.1, r * .3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        break;
      }
      case "Text": text(m.text || "Text", a.x, a.y, 2.6 * m.width / .55 * unit); break;
      case "Distance":
        ctx.setLineDash([lw * 2, lw * 1.5]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(a.x, a.y, unit * .5, 0, Math.PI * 2); ctx.arc(b.x, b.y, unit * .5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; text(label(m, calibration), (a.x + b.x) / 2, (a.y + b.y) / 2 - unit * 2.5, unit * 2.2, "center");
        break;
      default: {
        if (m.kind === "Dashed") ctx.setLineDash([lw * 2.2, lw * 1.6]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
        if (m.kind === "Arrow" || m.kind === "Dashed") {
          const ang = Math.atan2(b.y - a.y, b.x - a.x), s = lw * 3.2;
          ctx.beginPath(); ctx.moveTo(b.x + Math.cos(ang) * lw, b.y + Math.sin(ang) * lw);
          ctx.lineTo(b.x - Math.cos(ang - .5) * s, b.y - Math.sin(ang - .5) * s);
          ctx.lineTo(b.x - Math.cos(ang + .5) * s, b.y - Math.sin(ang + .5) * s); ctx.closePath(); ctx.fill();
        }
      }
    }
  }
  ctx.restore();
}
