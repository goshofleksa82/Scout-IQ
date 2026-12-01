"use client";

import { useEffect, useRef, type RefObject } from "react";
import { resolveDuration } from "../../lib/clip-export";

export type Angle = { id: string; name: string; videoName: string; offset: number };

/**
 * Extra camera angles shown inside the stage. Each follows the main video's clock
 * (angle time = main time + offset), mirroring play/pause/speed and correcting drift.
 * The focused angle fills the frame; the others sit as thumbnails. Angles are muted.
 */
export function AngleVideos({ angles, urls, main, focus, onFocus }: {
  angles: Angle[]; urls: Record<string, string>; main: RefObject<HTMLVideoElement | null>;
  focus: string; onFocus: (id: string) => void;
}) {
  const refs = useRef(new Map<string, HTMLVideoElement>());
  const anglesRef = useRef(angles);
  useEffect(() => { anglesRef.current = angles; }, [angles]);

  useEffect(() => {
    const sync = () => {
      const m = main.current;
      if (!m) return;
      for (const angle of anglesRef.current) {
        const v = refs.current.get(angle.id);
        if (!v || !Number.isFinite(v.duration) || v.readyState < 1) continue;
        const want = m.currentTime + angle.offset;
        const outside = want < 0 || want > v.duration;
        if (m.paused || outside) {
          if (!v.paused) v.pause();
          const target = Math.min(Math.max(want, 0), v.duration);
          if (Math.abs(v.currentTime - target) > .04) v.currentTime = target;
          continue;
        }
        if (v.playbackRate !== m.playbackRate) v.playbackRate = m.playbackRate;
        if (Math.abs(v.currentTime - want) > .25) v.currentTime = want;
        if (v.paused) void v.play().catch(() => {});
      }
    };
    const id = window.setInterval(sync, 150);
    const m = main.current;
    const events = ["play", "pause", "seeked", "ratechange"];
    events.forEach((e) => m?.addEventListener(e, sync));
    return () => { window.clearInterval(id); events.forEach((e) => m?.removeEventListener(e, sync)); };
  }, [main]);

  const linked = angles.filter((a) => urls[a.id]);
  if (!linked.length) return null;
  return <div className={`v-angles ${focus ? "has-focus" : ""}`}>
    {linked.map((a) => <button key={a.id} className={`v-angle ${focus === a.id ? "focused" : ""}`} onClick={() => onFocus(focus === a.id ? "" : a.id)}
      aria-pressed={focus === a.id} title={focus === a.id ? "Back to the main angle" : `Show ${a.name}`}>
      <video ref={(el) => { if (el) refs.current.set(a.id, el); else refs.current.delete(a.id); }} src={urls[a.id]} muted playsInline preload="auto" onLoadedMetadata={(e) => void resolveDuration(e.currentTarget)} aria-label={`${a.name} angle`} />
      <span>{a.name}</span>
    </button>)}
    {focus && <button className="v-angle v-angle-main" onClick={() => onFocus("")}>Main angle</button>}
  </div>;
}

export function AnglePanel({ angles, urls, onAdd, onRelink, onChange, onRemove }: {
  angles: Angle[]; urls: Record<string, string>;
  onAdd: (file: File) => void; onRelink: (id: string, file: File) => void;
  onChange: (id: string, fields: Partial<Angle>) => void; onRemove: (id: string) => void;
}) {
  return <div className="v-angle-panel">
    <h3>Camera angles</h3>
    <p className="v-hint">Add up to four more recordings of the same match (e.g. tactical camera, behind the goal). They play in sync with the main video; set each offset so the same moment lines up, using the nudge buttons while paused.</p>
    {angles.map((a) => <div key={a.id} className="archive-actions v-angle-row">
      <label>Name<input maxLength={60} value={a.name} onChange={(e) => onChange(a.id, { name: e.target.value || "Angle" })} /></label>
      <label>Offset (s)<input type="number" step=".04" min={-7200} max={7200} value={Number(a.offset.toFixed(2))} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && Math.abs(v) <= 7200) onChange(a.id, { offset: v }); }} /></label>
      {[-1, -.1, -.04, .04, .1, 1].map((d) => <button key={d} onClick={() => onChange(a.id, { offset: Math.round((a.offset + d) * 100) / 100 })}>{d > 0 ? "+" : ""}{d}</button>)}
      {!urls[a.id] && <label>Re-link “{a.videoName}”<input type="file" accept="video/*,.mkv" onChange={(e) => { const f = e.target.files?.[0]; if (f) onRelink(a.id, f); }} /></label>}
      <button onClick={() => onRemove(a.id)}>Remove</button>
    </div>)}
    {angles.length < 4 && <label className="v-angle-add">Add angle<input type="file" accept=".mp4,.webm,.mov,.m4v,.mkv,video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) onAdd(f); e.target.value = ""; }} /></label>}
  </div>;
}
