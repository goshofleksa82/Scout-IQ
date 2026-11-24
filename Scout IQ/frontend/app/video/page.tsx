"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { z } from "zod";
import { categories, eventsCsv, formatTime, projectSchema } from "../../lib/video-project.mjs";
import "../archive/archive.css";
import "./video.css";

type Project = z.infer<typeof projectSchema>;
type Tag = Project["events"][number];
type Mark = Tag["drawings"][number];
type Point = Mark["a"];
const empty: Project = { version: 1, title: "", match: "", videoName: "", categories, events: [] };
const colors: Mark["color"][] = ["#ffd67c", "#90cdff", "#ff8d89", "#ffffff"];

function saveFile(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Marks({ marks, arrow }: { marks: Mark[]; arrow: string }) {
  return marks.map(({ id, kind, a, b, color }) => {
    if (kind === "Rectangle") return <rect key={id} x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(a.x-b.x)} height={Math.abs(a.y-b.y)} stroke={color} />;
    if (kind === "Circle") return <ellipse key={id} cx={a.x} cy={a.y} rx={Math.abs(a.x-b.x)} ry={Math.abs(a.y-b.y)} stroke={color} />;
    return <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} markerEnd={kind === "Arrow" ? `url(#${arrow})` : undefined} />;
  });
}

export default function VideoPage() {
  const media = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stopAt = useRef<number | null>(null);
  const [source, setSource] = useState<File>();
  const [url, setUrl] = useState("");
  const [project, setProject] = useState<Project>(empty);
  const [category, setCategory] = useState(categories[0]);
  const [custom, setCustom] = useState("");
  const [selected, select] = useState("");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [drawing, setDrawing] = useState(false);
  const [shape, setShape] = useState<Mark["kind"]>("Arrow");
  const [ink, setInk] = useState<Mark["color"]>(colors[0]);
  const [draft, setDraft] = useState<Mark>();
  const arrow = useId().replaceAll(":", "");
  const active = project.events.find((e) => e.id === selected);
  const available = duration > 0 && !!url;
  const sorted = [...project.events].sort((a, b) => a.time - b.time);

  useEffect(() => {
    if (!source) return;
    const objectUrl = URL.createObjectURL(source);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [source]);

  function update(fields: Partial<Tag>) {
    setProject((current) => ({ ...current, events: current.events.map((entry) => entry.id === selected ? { ...entry, ...fields } : entry) }));
  }

  function tag() {
    if (!media.current || !available || project.events.length >= 1000) return;
    const id = crypto.randomUUID();
    const item: Tag = { id, category, time: media.current.currentTime, end: null, player: "", team: "", notes: "", drawings: [] };
    stopAt.current = null;
    media.current.pause();
    setProject((current) => ({ ...current, events: [...current.events, item] }));
    select(id);
    setDrawing(false);
  }

  function seek(seconds: number) {
    if (!media.current || !available || seconds > duration) return;
    media.current.pause();
    media.current.currentTime = seconds;
    stopAt.current = null;
    setTime(seconds);
  }

  function addCategory() {
    const label = custom.trim();
    if (!label || project.categories.length >= 60) return;
    if (!project.categories.includes(label)) setProject((p) => ({ ...p, categories: [...p.categories, label] }));
    setCategory(label);
    setCustom("");
  }

  function point(e: PointerEvent<SVGSVGElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (value: number) => Math.min(100, Math.max(0, value * 100));
    return { x: percent((e.clientX - rect.left) / rect.width), y: percent((e.clientY - rect.top) / rect.height) };
  }

  async function load(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error();
      const parsed = projectSchema.parse(JSON.parse(await file.text()));
      if (source && parsed.videoName && parsed.videoName !== source.name) {
        setSource(undefined);
        setUrl("");
        setDuration(0);
        setTime(0);
      }
      setProject(parsed);
      setCategory(parsed.categories[0]);
      select("");
      setDrawing(false);
      stopAt.current = null;
    } catch {
      setError("Choose a valid ScoutIQ project JSON file under 8 MB.");
    }
  }

  function chooseVideo(file?: File) {
    if (!file) return;
    setError("");
    if (!/\.(mp4|webm|mov|m4v)$/i.test(file.name) || file.size === 0 || file.size > 2 * 1024 ** 3) {
      setError("Choose a local MP4, WebM, MOV or M4V file under 2 GB.");
      return;
    }
    if (project.events.length && project.videoName && project.videoName !== file.name) {
      setError("This project is associated with " + project.videoName + ". Open its matching video.");
      return;
    }
    setDuration(0);
    setTime(0);
    setSource(file);
    setProject((p) => ({ ...p, videoName: file.name }));
  }

  return (
    <div className="archive-page video-page">
      <header><h1>Video analysis</h1><p>Review a local match, tag events and draw on selected moments. The footage stays on this device.</p></header>
      {!!error && <p role="alert">{error}</p>}
      <section className="archive-card">
        <h2>Project files</h2>
        <div className="archive-fields">
          <label>Project name<input maxLength={120} value={project.title} onChange={(e) => setProject({ ...project, title: e.target.value })} /></label>
          <label>Match reference<input maxLength={120} value={project.match} onChange={(e) => setProject({ ...project, match: e.target.value })} /></label>
          <label>Local video<input type="file" accept=".mp4,.webm,.mov,.m4v" onChange={(e) => chooseVideo(e.target.files?.[0])} /></label>
          <label>Open project JSON<input type="file" accept=".json,application/json" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
        <div className="archive-actions">
          <button onClick={() => saveFile(JSON.stringify(projectSchema.parse(project), null, 2), "scoutiq-project.json", "application/json")}>Save project JSON</button>
          <button disabled={!project.events.length} onClick={() => saveFile(eventsCsv(project), "scoutiq-events.csv", "text/csv;charset=utf-8")}>Export event CSV</button>
        </div>
      </section>
      {url && <section className="archive-card" aria-labelledby="playback">
        <h2 id="playback">Match video</h2>
        <div ref={stage} className="video-stage">
          <video ref={media} src={url} playsInline preload="metadata" onError={() => setError("This browser could not decode the selected video. Try MP4 with H.264 or WebM.")}
            onLoadedMetadata={(e) => {
              const length = e.currentTarget.duration;
              if (!Number.isFinite(length) || length > 86400) setError("This video has an unsupported duration.");
              else setDuration(length);
            }}
            onTimeUpdate={(e) => {
              const video = e.currentTarget;
              setTime(video.currentTime);
              if (stopAt.current !== null && video.currentTime >= stopAt.current) {
                video.pause();
                video.currentTime = stopAt.current;
                stopAt.current = null;
              }
            }}
            onPlay={() => setDrawing(false)}
            onKeyDown={(e) => {
              const video = e.currentTarget;
              if (e.code === "Space") { e.preventDefault(); if (video.paused) void video.play().catch(() => setError("Playback could not start.")); else video.pause(); }
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                seek(Math.max(0, Math.min(duration, video.currentTime + (e.key === "ArrowLeft" ? -5 : 5))));
              }
              if (e.key.toLowerCase() === "t") tag();
            }}
            tabIndex={0} aria-label="Match video. Space toggles playback. Arrow keys seek five seconds. T tags the current event."
          />
          {active && (drawing || Math.abs(time - active.time) < .15) && <svg className={drawing ? "video-marks editing" : "video-marks"} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden
            onPointerDown={(e) => { if (drawing && active.drawings.length < 50) { e.currentTarget.setPointerCapture(e.pointerId); const a=point(e); setDraft({ id: crypto.randomUUID(), kind: shape, a, b:a, color:ink }); } }}
            onPointerMove={(e) => { if (draft) setDraft({ ...draft, b: point(e) }); }}
            onPointerCancel={() => setDraft(undefined)}
            onPointerUp={(e) => { if (draft) { update({ drawings: [...active.drawings, { ...draft, b: point(e) }] }); setDraft(undefined); } }}>
            <defs><marker id={arrow} markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0 0 4 2 0 4Z" fill="context-stroke" /></marker></defs>
            <Marks marks={draft ? [...active.drawings, draft] : active.drawings} arrow={arrow} />
          </svg>}
        </div>
        <label>Seek to {formatTime(time)} / {formatTime(duration)}
          <input type="range" min={0} max={duration} step=".1" value={time} disabled={!available} onChange={(e) => seek(Number(e.target.value))} />
        </label>
        <div className="archive-actions">
          <button disabled={!available} onClick={() => { void media.current?.play().catch(() => setError("Playback could not start.")); }}>Play</button>
          <button disabled={!available} onClick={() => media.current?.pause()}>Pause</button>
          <button disabled={!available || !stage.current?.requestFullscreen} onClick={() => { void stage.current?.requestFullscreen().catch(() => setError("Fullscreen is unavailable.")); }}>Fullscreen</button>
          <label>Speed<select defaultValue="1" onChange={(e) => { if (media.current) media.current.playbackRate = Number(e.target.value); }}>
            {[.25,.5,.75,1,1.25,1.5,2].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}</select></label>
          <label>Event category<select value={category} onChange={(e) => setCategory(e.target.value)}>{project.categories.map((c) => <option key={c}>{c}</option>)}</select></label>
          <button disabled={!available || project.events.length >= 1000} onClick={tag}>Tag current time</button>
        </div>
      </section>}
      <section className="archive-card">
        <h2>Event timeline</h2>
        <form className="archive-actions" onSubmit={(e) => { e.preventDefault(); addCategory(); }}>
          <label>Custom category<input value={custom} maxLength={60} onChange={(e) => setCustom(e.target.value)} /></label>
          <button disabled={!custom.trim() || project.categories.length >= 60}>Add category</button>
        </form>
        {!sorted.length && <p>Open footage and tag an event to begin.</p>}
        {!!sorted.length && <ul className="video-moments">{sorted.map((item) => <li key={item.id}>
          <button aria-pressed={selected === item.id} onClick={() => { select(item.id); setDrawing(false); seek(item.time); }}>{formatTime(item.time)} · {item.category}{item.player ? ` · ${item.player}` : ""}</button>
        </li>)}</ul>}
        {active && <>
          <h3>{active.category} · {formatTime(active.time)}</h3>
          <div className="archive-fields">
            <label>Team reference<input maxLength={100} value={active.team} onChange={(e) => update({ team: e.target.value })} /></label>
            <label>Player reference<input maxLength={100} value={active.player} onChange={(e) => update({ player: e.target.value })} /></label>
            <label>Event notes<textarea maxLength={2000} value={active.notes} onChange={(e) => update({ notes: e.target.value })} /></label>
          </div>
          <div className="archive-actions">
            <button disabled={!available || time <= active.time} onClick={() => update({ end: time })}>Set current time as clip end</button>
            {active.end !== null && <>
              <span>Clip ends at {formatTime(active.end)}</span>
              <button disabled={!available || active.end > duration} onClick={() => {
                seek(active.time); stopAt.current = active.end;
                void media.current?.play().catch(() => setError("Clip playback could not start."));
              }}>Preview clip</button>
            </>}
          </div>
          <div className="archive-actions">
            <button disabled={!available || active.time > duration} aria-pressed={drawing} onClick={() => { seek(active.time); setDrawing(!drawing); }}>{drawing ? "Finish drawing" : "Draw at event time"}</button>
            {drawing && <>
              <label>Shape<select value={shape} onChange={(e) => setShape(e.target.value as Mark["kind"])}>{["Line","Arrow","Circle","Rectangle"].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label>Color<select value={ink} onChange={(e) => setInk(e.target.value as Mark["color"])}>{colors.map((value, i) => <option key={value} value={value}>{["Gold","Blue","Coral","White"][i]}</option>)}</select></label>
            </>}
            <button disabled={!active.drawings.length} onClick={() => update({ drawings: active.drawings.slice(0,-1) })}>Undo last mark</button>
            <button onClick={() => { setProject((p) => ({ ...p, events: p.events.filter((item) => item.id !== selected) })); select(""); setDrawing(false); }}>Remove event</button>
          </div>
          {drawing && <p>Drag on the video to place a mark.</p>}
        </>}
      </section>
    </div>
  );
}
