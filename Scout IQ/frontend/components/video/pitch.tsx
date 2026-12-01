"use client";

import type { PointerEvent, ReactNode } from "react";

type P = { x: number; y: number };
const L = 105, W = 68, PAD = 3;
/** Pitch percent (x along the length, attacking right) to drawing metres. */
export const mx = (x: number) => (x / 100) * L;
export const my = (y: number) => (y / 100) * W;

export function PitchLines() {
  const box = (depth: number, span: number, right: boolean) =>
    <rect x={right ? L - depth : 0} y={(W - span) / 2} width={depth} height={span} />;
  return <g fill="none" stroke="#6f9a7f" strokeWidth=".35">
    <rect x="0" y="0" width={L} height={W} fill="#1d4a31" />
    <line x1={L / 2} y1="0" x2={L / 2} y2={W} />
    <circle cx={L / 2} cy={W / 2} r="9.15" />
    {box(16.5, 40.32, false)}{box(16.5, 40.32, true)}{box(5.5, 18.32, false)}{box(5.5, 18.32, true)}
    <rect x="-1.5" y={W / 2 - 3.66} width="1.5" height="7.32" /><rect x={L} y={W / 2 - 3.66} width="1.5" height="7.32" />
    <circle cx="11" cy={W / 2} r=".35" fill="#6f9a7f" /><circle cx={L - 11} cy={W / 2} r=".35" fill="#6f9a7f" />
    <circle cx={L / 2} cy={W / 2} r=".35" fill="#6f9a7f" />
  </g>;
}

export function Pitch({ children, onPick, label, className }: {
  children?: ReactNode; onPick?: (p: P) => void; label: string; className?: string;
}) {
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const metresX = -PAD + ((e.clientX - r.left) / r.width) * (L + 2 * PAD);
    const metresY = -PAD + ((e.clientY - r.top) / r.height) * (W + 2 * PAD);
    const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    onPick({ x: clamp((metresX / L) * 100), y: clamp((metresY / W) * 100) });
  };
  return (
    <svg className={`v-pitch ${className ?? ""}`} viewBox={`${-PAD} ${-PAD} ${L + 2 * PAD} ${W + 2 * PAD}`} role={onPick ? "button" : "img"} aria-label={label}
      style={{ aspectRatio: `${L + 2 * PAD} / ${W + 2 * PAD}`, cursor: onPick ? "crosshair" : undefined }} onPointerDown={pick}>
      <PitchLines />
      {children}
    </svg>
  );
}

/** Location dot plus optional arrow to the target. Inputs are pitch percent. */
export function PitchEvent({ at, to, color, outcome, title }: { at: P; to: P | null; color: string; outcome: string; title?: string }) {
  const a = { x: mx(at.x), y: my(at.y) }, b = to && { x: mx(to.x), y: my(to.y) };
  return <g>
    {title && <title>{title}</title>}
    {b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth=".5" opacity=".85" strokeDasharray={outcome === "fail" ? "1.4 1" : undefined} />}
    {b && <circle cx={b.x} cy={b.y} r=".6" fill={color} opacity=".85" />}
    <circle cx={a.x} cy={a.y} r="1.2" fill={outcome === "fail" ? "#0e1824" : color} stroke={color} strokeWidth=".45" />
  </g>;
}
