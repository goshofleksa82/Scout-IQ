"use client";

import type { Mark } from "./marks";

const sec = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)} s`;

/**
 * Drawings on the selected tag: choose one to move/keyframe or track, and set when it
 * appears. Times are relative to the tagged moment (negative = before it).
 */
export function MarkPanel({ marks, selected, rel, clip, tracking, onSelect, onChange, onRemove, onTrack, onCancelTrack }: {
  marks: Mark[]; selected: string; rel: number; clip: [number, number];
  tracking: { done: number; total: number } | null;
  onSelect: (id: string) => void; onChange: (id: string, fields: Partial<Mark>) => void;
  onRemove: (id: string) => void; onTrack: (id: string) => void; onCancelTrack: () => void;
}) {
  if (!marks.length) return <p className="v-hint">No drawings yet. Press Draw, sketch on the frame, then come back here to animate or track them.</p>;
  return <div className="v-mark-panel">
    <h3>Drawings &amp; animation</h3>
    <p className="v-hint">Select a drawing, then use <strong>Move</strong> in the drawing tools and drag it at different moments: each drag records a keyframe and ScoutIQ animates in between. <strong>Track player</strong> follows the player under a spotlight automatically; correct any drift by moving it.</p>
    {tracking && <div className="v-export" role="status">Tracking… {Math.round((tracking.done / Math.max(1, tracking.total)) * 100)}%
      <progress max={tracking.total} value={tracking.done} /><button onClick={onCancelTrack}>Cancel</button></div>}
    <ul>
      {marks.map((m, i) => {
        const show = m.show ?? (m.keys.length > 1 ? [m.keys[0].t, m.keys[m.keys.length - 1].t] as [number, number] : null);
        return <li key={m.id} data-selected={selected === m.id || undefined}>
          <button className="v-mark-pick" onClick={() => onSelect(selected === m.id ? "" : m.id)} aria-pressed={selected === m.id}>
            <span className="v-chip" style={{ background: m.color }} />{i + 1}. {m.kind}{m.text ? ` “${m.text}”` : ""}
            <small>{m.keys.length ? `${m.keys.length} keyframes${m.tracked ? " · tracked" : ""}` : "static"}</small>
          </button>
          {selected === m.id && <div className="v-mark-edit">
            <label className="v-check"><input type="checkbox" checked={!!show} onChange={(e) => onChange(m.id, { show: e.target.checked ? [Math.max(clip[0], -2), Math.min(clip[1], 3)] : null })} /> Show during playback</label>
            {show && <>
              <label>From<input type="number" step=".1" value={Number(show[0].toFixed(1))} min={clip[0]} max={show[1]} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v <= show[1]) onChange(m.id, { show: [v, show[1]] }); }} /></label>
              <label>Until<input type="number" step=".1" value={Number(show[1].toFixed(1))} min={show[0]} max={clip[1]} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= show[0]) onChange(m.id, { show: [show[0], v] }); }} /></label>
              <button onClick={() => onChange(m.id, { show: [Math.round(rel * 10) / 10, show[1]] })}>From = now</button>
              <button onClick={() => onChange(m.id, { show: [show[0], Math.round(rel * 10) / 10] })}>Until = now</button>
            </>}
            {!show && <span className="v-hint">Freeze-frame only (shown when playback holds on the tagged moment).</span>}
            <span className="v-hint">Now {sec(rel)} from the tag.</span>
            <button disabled={!!tracking} onClick={() => onTrack(m.id)} title="Follow the player under this drawing through the clip">⌖ Track player</button>
            <button disabled={!m.keys.length} onClick={() => onChange(m.id, { keys: [], tracked: false })}>Clear keyframes</button>
            <button disabled={!m.keys.some((k) => Math.abs(k.t - rel) < .05)} onClick={() => onChange(m.id, { keys: m.keys.filter((k) => Math.abs(k.t - rel) >= .05) })}>Delete keyframe here</button>
            <button className="v-danger" onClick={() => onRemove(m.id)}>Delete drawing</button>
          </div>}
        </li>;
      })}
    </ul>
  </div>;
}
