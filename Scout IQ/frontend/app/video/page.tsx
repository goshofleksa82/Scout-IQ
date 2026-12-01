"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { z } from "zod";
import {
  calibrationError, clipBounds, codeForKey, emptyProject, eventsCsv, eventsFromCsv, filterEvents, formatTime, homography,
  markKinds, neighbour, parseProject, pitchLandmarks, playbackEnd, playerSummary, projectPoint, projectSchema, reservedKeys,
  summarize, thirds, markAt, setKey, visibleMarks, autoTags,
} from "../../lib/video-project.mjs";
import { Marks, type Mark } from "../../components/video/marks";
import { Timeline } from "../../components/video/timeline";
import { Pitch, PitchEvent } from "../../components/video/pitch";
import { exportClips, recordingType, resolveDuration, type ExportItem } from "../../lib/clip-export";
import { trackMark } from "../../lib/tracker";
import { LiveCapture, type LiveTag } from "../../components/video/live-capture";
import { AngleVideos, AnglePanel, type Angle } from "../../components/video/angles";
import { AutoTagPanel, type MatchEventInput } from "../../components/video/auto-tags";
import { MarkPanel } from "../../components/video/mark-panel";
import "../archive/archive.css";
import "./video.css";

type Project = z.infer<typeof projectSchema>;
type Tag = Project["events"][number];
type Code = Project["codes"][number];
type Side = Tag["side"];
type Point = Mark["a"];
type Mode = "none" | "draw" | "calibrate" | "locate";
type Queue = { ids: string[]; index: number; frozenDone: boolean };

const AUTOSAVE = "scoutiq.video.autosave.v2";
const inks = ["#ffd67c", "#90cdff", "#ff8d89", "#9be8b4", "#ffffff", "#c7a8ff"];
const uuid = () => crypto.randomUUID();

function saveFile(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const noSubscribe = () => () => {};
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
const clampPct = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 100) / 100;
const shiftMark = (m: Mark, dx: number, dy: number): Mark => ({
  ...m, a: { x: clampPct(m.a.x + dx), y: clampPct(m.a.y + dy) }, b: { x: clampPct(m.b.x + dx), y: clampPct(m.b.y + dy) },
  points: m.points.map((q) => ({ x: clampPct(q.x + dx), y: clampPct(q.y + dy) })),
});
const slug = (s: string) => s.trim().replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "scoutiq";

export default function VideoPage() {
  const media = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [source, setSource] = useState<File>();
  const [url, setUrl] = useState("");
  const [project, setProject] = useState<Project>(() => emptyProject() as Project);
  const [selected, select] = useState("");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [aspect, setAspect] = useState(16 / 9);
  const [unit, setUnit] = useState(8);
  const [paused, setPaused] = useState(true);
  const [rate, setRate] = useState(1);
  const [fps, setFps] = useState(25);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [nextSide, setNextSide] = useState<Side>("home");
  const [pauseOnTag, setPauseOnTag] = useState(false);
  const [mode, setMode] = useState<Mode>("none");
  const [kind, setKind] = useState<Mark["kind"]>("Arrow");
  const [ink, setInk] = useState(inks[0]);
  const [width, setWidth] = useState(.55);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Mark>();
  const [landmark, setLandmark] = useState(0);
  const [locateStep, setLocateStep] = useState<"location" | "target">("location");
  const [filters, setFilters] = useState({ category: "", side: "", outcome: "", query: "" });
  const [queue, setQueue] = useState<Queue | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [help, setHelp] = useState(false);
  const [restore, setRestore] = useState<Project | null>(null);
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  const [captions, setCaptions] = useState(true);
  const [playlistName, setPlaylistName] = useState("");
  const [newCode, setNewCode] = useState({ label: "", key: "", lead: 3, lag: 4 });
  const [moving, setMoving] = useState(false);
  const [markSel, setMarkSel] = useState("");
  const [drag, setDrag] = useState<{ id: string; from: Point; dx: number; dy: number } | null>(null);
  const [tracking, setTracking] = useState<{ done: number; total: number } | null>(null);
  const [angleUrls, setAngleUrls] = useState<Record<string, string>>({});
  const [focusAngle, setFocusAngle] = useState("");
  const [live, setLive] = useState(false);
  const trackAbort = useRef<AbortController | null>(null);
  const animatedRef = useRef(false);
  const angleUrlsRef = useRef(angleUrls);
  useEffect(() => { angleUrlsRef.current = angleUrls; }, [angleUrls]);

  const redo = useRef<Mark[]>([]);
  const queueRef = useRef<Queue | null>(null);
  const frozenRef = useRef(false);
  const projectRef = useRef(project);
  const abort = useRef<AbortController | null>(null);
  projectRef.current = project;
  queueRef.current = queue;

  const available = duration > 0 && !!url;
  const queued = queue ? project.events.find((e) => e.id === queue.ids[queue.index]) : undefined;
  const active = queued ?? project.events.find((e) => e.id === selected);
  const codeColor = useMemo(() => new Map(project.codes.map((c) => [c.label, c.color])), [project.codes]);
  const visible = useMemo(() => filterEvents(project.events, filters) as Tag[], [project.events, filters]);
  const landmarks = useMemo(() => pitchLandmarks(project.pitch.length, project.pitch.width), [project.pitch]);
  const calibrationH = useMemo(() => (active?.calibration && active.calibration.pairs.length >= 4 ? homography(active.calibration.pairs) : null), [active?.calibration]);
  const rms = calibrationH && active?.calibration ? calibrationError(calibrationH, active.calibration.pairs) : null;
  // Server render assumes recording works so the hint does not cause a hydration mismatch.
  const canRecord = useSyncExternalStore(noSubscribe, () => !!recordingType(), () => true);
  const animated = !!active?.drawings.some((m) => m.keys.length || m.show);
  useEffect(() => { animatedRef.current = animated; }, [animated]);

  /* ---------------- media lifecycle ---------------- */

  useEffect(() => {
    if (!source) return;
    const objectUrl = URL.createObjectURL(source);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [source]);

  useEffect(() => () => { Object.values(angleUrlsRef.current).forEach((u) => URL.revokeObjectURL(u)); }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setUnit(el.clientWidth / 100));
    ro.observe(el);
    return () => ro.disconnect();
  }, [url]);

  // Autosave so a closed tab never loses a coding session.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUTOSAVE);
      if (raw) {
        const parsed = parseProject(JSON.parse(raw)) as Project;
        if (parsed.events.length || parsed.title) setRestore(parsed);
      }
    } catch { /* ignore corrupt autosave */ }
  }, []);
  useEffect(() => {
    if (restore) return;
    const id = window.setTimeout(() => {
      try {
        if (project.events.length || project.title) localStorage.setItem(AUTOSAVE, JSON.stringify(project));
      } catch { setNotice("Autosave is full or unavailable in this browser. Save the project JSON regularly."); }
    }, 800);
    return () => window.clearTimeout(id);
  }, [project, restore]);

  /* ---------------- project updates ---------------- */

  const updateEvent = useCallback((id: string, fields: Partial<Tag>) => {
    setProject((p) => ({ ...p, events: p.events.map((e) => (e.id === id ? { ...e, ...fields } : e)) }));
  }, []);
  const update = (fields: Partial<Tag>) => { if (active) updateEvent(active.id, fields); };

  const seek = useCallback((seconds: number, keepPlaying = false) => {
    const v = media.current;
    if (!v || !Number.isFinite(seconds)) return;
    if (!keepPlaying) v.pause();
    v.currentTime = Math.max(0, Math.min(v.duration || seconds, seconds));
    setTime(v.currentTime);
  }, []);

  const play = useCallback(() => { void media.current?.play().catch(() => setError("Playback could not start.")); }, []);

  function tag(code: Code) {
    const v = media.current;
    if (!v || !available) return;
    if (project.events.length >= 2000) { setError("A project holds up to 2,000 tags. Start a second project for this match."); return; }
    const t = v.currentTime;
    const { start, end } = clipBounds(t, code, duration);
    const item: Tag = {
      id: uuid(), category: code.label, time: t, start, end, side: nextSide, outcome: "",
      team: nextSide ? project.teams[nextSide].name : "", player: "", notes: "",
      location: null, target: null, freeze: 3, drawings: [], calibration: null,
    };
    setProject((p) => ({ ...p, events: [...p.events, item] }));
    select(item.id);
    if (pauseOnTag) v.pause();
    setNotice(`${code.label} tagged at ${formatTime(t)}${nextSide ? ` for ${project.teams[nextSide].name}` : ""}.`);
  }

  function removeEvent(id: string) {
    setProject((p) => ({
      ...p, events: p.events.filter((e) => e.id !== id),
      playlists: p.playlists.map((l) => ({ ...l, eventIds: l.eventIds.filter((x) => x !== id) })),
    }));
    if (selected === id) select("");
    setMode("none");
  }

  /* ---------------- playlists / presentation ---------------- */

  const stopQueue = useCallback(() => {
    queueRef.current = null;
    setQueue(null);
    frozenRef.current = false;
    setFrozen(false);
  }, []);

  function startQueue(ids: string[]) {
    const items = ids.filter((id) => project.events.some((e) => e.id === id));
    if (!items.length || !available) return;
    setMode("none");
    const q = { ids: items, index: 0, frozenDone: false };
    queueRef.current = q;
    setQueue(q);
    const first = project.events.find((e) => e.id === items[0])!;
    select(first.id);
    seek(first.start);
    play();
  }

  const advance = useCallback((dir = 1) => {
    const q = queueRef.current;
    if (!q) return;
    const index = q.index + dir;
    if (index < 0 || index >= q.ids.length) { media.current?.pause(); stopQueue(); return; }
    const next = { ...q, index, frozenDone: false };
    queueRef.current = next;
    setQueue(next);
    frozenRef.current = false;
    setFrozen(false);
    const e = projectRef.current.events.find((x) => x.id === next.ids[index]);
    if (!e) return;
    select(e.id);
    seek(e.start);
    play();
  }, [play, seek, stopQueue]);

  // Frame loop while playing: smooth playhead, clip boundaries and freeze-frames for drawings.
  useEffect(() => {
    const v = media.current;
    if (!v || paused) return;
    let raf = 0, last = -1;
    const loop = () => {
      const t = v.currentTime;
      if (Math.abs(t - last) > (animatedRef.current ? .03 : .08)) { last = t; setTime(t); }
      const q = queueRef.current;
      if (q) {
        const e = projectRef.current.events.find((x) => x.id === q.ids[q.index]);
        if (!e) { advance(); return; }
        if (!q.frozenDone && e.drawings.length && e.freeze > 0 && t >= e.time) {
          q.frozenDone = true;
          v.pause();
          v.currentTime = e.time;
          frozenRef.current = true;
          setFrozen(true);
          window.setTimeout(() => {
            if (frozenRef.current && queueRef.current === q) { frozenRef.current = false; setFrozen(false); play(); }
          }, e.freeze * 1000);
          return;
        }
        if (t >= playbackEnd(e)) { advance(); return; }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused, advance, play]);

  function savePlaylist() {
    const name = playlistName.trim() || `Playlist ${project.playlists.length + 1}`;
    if (!visible.length || project.playlists.length >= 50) return;
    setProject((p) => ({ ...p, playlists: [...p.playlists, { id: uuid(), name: name.slice(0, 80), eventIds: visible.slice(0, 1000).map((e) => e.id) }] }));
    setPlaylistName("");
    setNotice(`Saved “${name}” with ${Math.min(visible.length, 1000)} clips.`);
  }

  async function exportVideo(ids: string[], name: string) {
    const v = media.current;
    if (!v || !available || exporting) return;
    stopQueue();
    setMode("none");
    const items: ExportItem[] = ids.map((id) => project.events.find((e) => e.id === id)).filter((e): e is Tag => !!e).map((e) => ({
      start: e.start, end: Math.min(duration, playbackEnd(e)), time: e.time, freeze: e.freeze, marks: e.drawings, calibration: e.calibration,
      caption: [e.category, e.side ? project.teams[e.side].name : e.team, e.player, e.outcome === "success" ? "✓" : e.outcome === "fail" ? "✗" : ""].filter(Boolean).join(" · "),
    }));
    if (!items.length) return;
    abort.current = new AbortController();
    setExporting({ done: 0, total: 1 });
    setError("");
    try {
      const result = await exportClips(v, items, { signal: abort.current.signal, captions, onProgress: (done, total) => setExporting({ done, total }) });
      if (result) { saveFile(result.blob, `${slug(name)}.${result.extension}`, result.blob.type); setNotice(`Exported ${items.length} clip${items.length > 1 ? "s" : ""}.`); }
      else if (!abort.current.signal.aborted) setError("This browser cannot record video. Try a current Chrome, Edge or Firefox.");
    } catch {
      setError("Export stopped: the browser could not record this video.");
    } finally {
      setExporting(null);
      abort.current = null;
    }
  }

  /* ---------------- drawing / calibration / locate ---------------- */

  function startMode(next: Mode) {
    if (!active) return;
    stopQueue();
    if (mode === next) { setMode("none"); return; }
    seek(active.time);
    setMode(next);
    redo.current = [];
    if (next === "locate") setLocateStep(active.location ? "target" : "location");
  }

  function pointOf(e: PointerEvent<SVGSVGElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    const pct = (v: number) => Math.round(Math.min(100, Math.max(0, v * 100)) * 100) / 100;
    return { x: pct((e.clientX - r.left) / r.width), y: pct((e.clientY - r.top) / r.height) };
  }

  function onOverlayDown(e: PointerEvent<SVGSVGElement>) {
    if (!active) return;
    const p = pointOf(e);
    if (mode === "calibrate") {
      const pairs = active.calibration?.pairs ?? [];
      if (pairs.length >= 20) return;
      const lm = landmarks[landmark];
      const nextPairs = [...pairs.filter((x) => x.landmark !== lm.name), { landmark: lm.name, image: p, pitch: { x: lm.x, y: lm.y } }];
      update({ calibration: { pairs: nextPairs } });
      const used = new Set(nextPairs.map((x) => x.landmark));
      const free = landmarks.findIndex((l, i) => i > landmark && !used.has(l.name));
      if (free >= 0) setLandmark(free);
      return;
    }
    if (mode === "locate") {
      if (!calibrationH) return;
      const m = projectPoint(calibrationH, p);
      if (!m) return;
      const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
      const pt = { x: clamp((m.x / project.pitch.length) * 100), y: clamp((m.y / project.pitch.width) * 100) };
      if (locateStep === "location") { update({ location: pt, target: null }); setLocateStep("target"); }
      else { update({ target: pt }); setLocateStep("location"); }
      return;
    }
    if (mode === "draw" && moving) {
      const rel = time - active.time;
      const near = active.drawings.map((m) => ({ m, at: markAt(m, rel) as Mark }))
        .map(({ m, at }) => ({ id: m.id, d: Math.min(Math.hypot(at.a.x - p.x, (at.a.y - p.y) / aspect), Math.hypot(at.b.x - p.x, (at.b.y - p.y) / aspect)) }))
        .sort((x, y) => x.d - y.d)[0];
      const id = markSel && active.drawings.some((m) => m.id === markSel) ? markSel : near && near.d < 6 ? near.id : "";
      if (!id) return;
      setMarkSel(id);
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ id, from: p, dx: 0, dy: 0 });
      return;
    }
    if (mode !== "draw" || active.drawings.length >= 80) return;
    if (kind === "Text") {
      update({ drawings: [...active.drawings, { ...windowFor(), id: uuid(), kind, a: p, b: p, points: [], text: (text.trim() || "Text").slice(0, 80), color: ink, width, keys: [], tracked: false }] });
      redo.current = [];
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraft({ ...windowFor(), id: uuid(), kind, a: p, b: p, points: kind === "Freehand" || kind === "Zone" ? [p] : [], text: "", color: ink, width, keys: [], tracked: false });
  }

  function onOverlayMove(e: PointerEvent<SVGSVGElement>) {
    if (drag) { const p = pointOf(e); setDrag({ ...drag, dx: p.x - drag.from.x, dy: p.y - drag.from.y }); return; }
    if (!draft) return;
    const p = pointOf(e);
    if (draft.kind === "Freehand" || draft.kind === "Zone") {
      const last = draft.points[draft.points.length - 1];
      if (draft.points.length < 400 && Math.hypot(p.x - last.x, p.y - last.y) > .4) setDraft({ ...draft, b: p, points: [...draft.points, p] });
    } else setDraft({ ...draft, b: p });
  }

  function onOverlayUp(e: PointerEvent<SVGSVGElement>) {
    if (drag && active) { applyMove(drag.id, drag.dx, drag.dy); setDrag(null); return; }
    if (!draft || !active) return;
    const done = draft.kind === "Freehand" || draft.kind === "Zone" ? draft : { ...draft, b: pointOf(e) };
    const tiny = Math.hypot(done.b.x - done.a.x, done.b.y - done.a.y) < .3 && done.kind !== "Spotlight" && done.points.length < 3;
    if (!tiny) { update({ drawings: [...active.drawings, done] }); redo.current = []; }
    setDraft(undefined);
  }

  /** Drawings made away from the tagged moment appear for 3 s from where they were drawn. */
  function windowFor(): { show: [number, number] | null } {
    if (!active) return { show: null };
    const rel = Math.round((time - active.time) * 10) / 10;
    return Math.abs(rel) > .15 ? { show: [rel, Math.min(rel + 3, playbackEnd(active) - active.time)] } : { show: null };
  }

  function updateMark(id: string, fields: Partial<Mark>) {
    if (!active) return;
    update({ drawings: active.drawings.map((m) => (m.id === id ? { ...m, ...fields } : m)) });
  }

  /** Drag result: on the tagged frame of a static drawing it just moves; anywhere else it records a keyframe. */
  function applyMove(id: string, dx: number, dy: number) {
    if (!active || (Math.abs(dx) < .05 && Math.abs(dy) < .05)) return;
    const mark = active.drawings.find((m) => m.id === id);
    if (!mark) return;
    const rel = time - active.time;
    if (!mark.keys.length && Math.abs(rel) < .05) { updateMark(id, shiftMark(mark, dx, dy)); return; }
    const now = shiftMark(markAt(mark, rel) as Mark, dx, dy);
    const seeded = mark.keys.length ? mark : setKey(mark, 0, mark.a, mark.b) as Mark;
    updateMark(id, { keys: (setKey(seeded, rel, now.a, now.b) as Mark).keys });
  }

  async function runTrack(id: string) {
    const v = media.current;
    if (!v || !active || tracking) return;
    const mark = active.drawings.find((m) => m.id === id);
    if (!mark) return;
    stopQueue();
    const tagId = active.id, controller = new AbortController();
    trackAbort.current = controller;
    setTracking({ done: 0, total: 1 });
    setError("");
    try {
      const result = await trackMark(v, markAt(mark, 0) as Mark, active.time, active.start, playbackEnd(active), {
        signal: controller.signal, onProgress: (done, total) => setTracking({ done, total }),
      });
      if (controller.signal.aborted || result.keys.length < 2) { if (!controller.signal.aborted) setError("The player could not be followed from this frame. Try a larger spotlight on a clearly visible player."); return; }
      const first = result.keys[0].t, last = result.keys[result.keys.length - 1].t;
      setProject((p) => ({ ...p, events: p.events.map((e) => (e.id !== tagId ? e : { ...e, drawings: e.drawings.map((m) => (m.id !== id ? m : { ...m, keys: result.keys, tracked: true, show: m.show ?? [first, last] })) })) }));
      setNotice(`Tracked the player over ${(last - first).toFixed(1)} s (${result.keys.length} positions).${result.lostForward || result.lostBackward ? " Tracking stopped where the player was lost; drag the drawing with Move to correct or extend it." : ""}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tracking failed in this browser.");
    } finally {
      setTracking(null);
      trackAbort.current = null;
    }
  }

  function addAngle(file: File) {
    if (!/\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name) || file.size === 0 || file.size > 8 * 1024 ** 3) { setError("Choose a local MP4, WebM, MOV, M4V or MKV file under 8 GB."); return; }
    if (project.angles.length >= 4) return;
    const id = uuid();
    setAngleUrls((u) => ({ ...u, [id]: URL.createObjectURL(file) }));
    setProject((p) => ({ ...p, angles: [...p.angles, { id, name: (file.name.replace(/\.[^.]+$/, "").trim() || "Angle").slice(0, 60), videoName: file.name.slice(0, 255), offset: 0 }] }));
  }
  function relinkAngle(id: string, file: File) {
    setAngleUrls((u) => { if (u[id]) URL.revokeObjectURL(u[id]); return { ...u, [id]: URL.createObjectURL(file) }; });
    setProject((p) => ({ ...p, angles: p.angles.map((a) => (a.id === id ? { ...a, videoName: file.name.slice(0, 255) } : a)) }));
  }
  function changeAngle(id: string, fields: Partial<Angle>) {
    setProject((p) => ({ ...p, angles: p.angles.map((a) => (a.id === id ? { ...a, ...fields } : a)) }));
  }
  function removeAngle(id: string) {
    setAngleUrls((u) => { if (u[id]) URL.revokeObjectURL(u[id]); const rest = { ...u }; delete rest[id]; return rest; });
    setProject((p) => ({ ...p, angles: p.angles.filter((a) => a.id !== id) }));
    if (focusAngle === id) setFocusAngle("");
  }

  function finishLive(file: File, tags: LiveTag[]) {
    setLive(false);
    chooseVideo(file);
    const items: Tag[] = tags.flatMap((t) => {
      const code = project.codes.find((c) => c.label === t.label);
      if (!code) return [];
      const { start, end } = clipBounds(t.time, code, t.time + code.lag + 1);
      return [{ id: uuid(), category: code.label, time: t.time, start, end, side: t.side, outcome: "" as const,
        team: t.side ? project.teams[t.side].name : "", player: "", notes: "Live tag.", location: null, target: null, freeze: 3, drawings: [], calibration: null }];
    });
    setProject((p) => ({ ...p, events: [...p.events, ...items].slice(0, 2000) }));
    setNotice(`Live recording opened with ${items.length} tags. Save the project and keep the video file together.`);
  }

  function createAutoTags(events: MatchEventInput[], label: string) {
    const { tags, codes, skipped } = autoTags(project, events, uuid, duration || Infinity);
    const room = Math.max(0, 2000 - project.events.length);
    const next = { ...project, codes, events: [...project.events, ...(tags as Tag[]).slice(0, room)] };
    if (!projectSchema.safeParse(next).success) { setError("Those events could not be added to this project."); return; }
    setProject(next);
    setNotice(`Created ${Math.min(tags.length, room)} auto-tags from ${label}.${skipped.length ? ` Skipped ${skipped.length}: ${skipped.slice(0, 3).join("; ")}${skipped.length > 3 ? "…" : ""}.` : ""}`);
  }

  function undoMark() {
    if (!active?.drawings.length) return;
    redo.current.push(active.drawings[active.drawings.length - 1]);
    update({ drawings: active.drawings.slice(0, -1) });
  }
  function redoMark() {
    const m = redo.current.pop();
    if (m && active) update({ drawings: [...active.drawings, m] });
  }

  /* ---------------- keyboard ---------------- */

  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || live) return;
    const v = media.current;
    const key = e.key.toLowerCase();
    if (key === "?") { setHelp((h) => !h); return; }
    if (key === "escape") { setMode("none"); setDraft(undefined); setHelp(false); if (queue) { stopQueue(); v?.pause(); } return; }
    if (!v || !available) return;
    const code = codeForKey(project.codes, key);
    if (code) { e.preventDefault(); tag(code); return; }
    switch (key) {
      case " ": case "k":
        e.preventDefault();
        if (key === " " && v.paused) play(); else v.pause();
        if (key === "k") { v.playbackRate = 1; setRate(1); }
        break;
      case "l":
        if (v.paused) { v.playbackRate = 1; setRate(1); play(); }
        else { const r = Math.min(4, v.playbackRate * 2); v.playbackRate = r; setRate(r); }
        break;
      case "j": seek(v.currentTime - 5, !v.paused); break;
      case "arrowleft": e.preventDefault(); seek(v.currentTime - (e.shiftKey ? 1 : 5), !v.paused); break;
      case "arrowright": e.preventDefault(); seek(v.currentTime + (e.shiftKey ? 1 : 5), !v.paused); break;
      case ",": seek(v.currentTime - 1 / fps); break;
      case ".": seek(v.currentTime + 1 / fps); break;
      case "[": if (queue) advance(-1); else { const t = neighbour(project.events, v.currentTime, -1); if (t !== undefined) seek(t); } break;
      case "]": if (queue) advance(1); else { const t = neighbour(project.events, v.currentTime, 1); if (t !== undefined) seek(t); } break;
      case "h": setNextSide("home"); if (active && !queue) update({ side: "home", team: project.teams.home.name }); break;
      case "a": setNextSide("away"); if (active && !queue) update({ side: "away", team: project.teams.away.name }); break;
      case "s": if (active) update({ outcome: active.outcome === "success" ? "" : "success" }); break;
      case "x": if (active) update({ outcome: active.outcome === "fail" ? "" : "fail" }); break;
      case "d": startMode("draw"); break;
      case "z": undoMark(); break;
      case "f": void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen())?.catch(() => {}); break;
      case "delete": case "backspace": if (active && !queue) { e.preventDefault(); removeEvent(active.id); } break;
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* ---------------- files ---------------- */

  async function load(file?: File) {
    if (!file) return;
    setError("");
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error();
      const parsed = parseProject(JSON.parse(await file.text())) as Project;
      if (source && parsed.videoName && parsed.videoName !== source.name) { setSource(undefined); setUrl(""); setDuration(0); setTime(0); }
      setProject(parsed);
      select(""); stopQueue(); setMode("none"); setRestore(null);
      setNotice(`Opened “${parsed.title || "Untitled"}” with ${parsed.events.length} tags.`);
    } catch {
      setError("Choose a valid ScoutIQ project JSON file under 16 MB.");
    }
  }

  async function importCsv(file?: File) {
    if (!file) return;
    setError("");
    if (file.size > 4 * 1024 * 1024) { setError("Choose a CSV under 4 MB."); return; }
    const { events, errors } = eventsFromCsv(await file.text(), uuid);
    const room = 2000 - project.events.length;
    const added = (events as Tag[]).slice(0, Math.max(0, room));
    const known = new Set(project.codes.map((c) => c.label));
    const newCodes = [...new Set(added.map((e) => e.category))].filter((l) => !known.has(l)).slice(0, 60 - project.codes.length)
      .map((label, i) => ({ label, key: "", lead: 3, lag: 4, color: inks[i % inks.length] }));
    const allowed = new Set([...known, ...newCodes.map((c) => c.label)]);
    const kept = added.filter((e) => allowed.has(e.category));
    const next = { ...project, codes: [...project.codes, ...newCodes], events: [...project.events, ...kept] };
    if (!projectSchema.safeParse(next).success) { setError("That CSV could not be merged into this project."); return; }
    setProject(next);
    setNotice(`Imported ${kept.length} tags${errors.length ? `; skipped ${errors.length + (events.length - kept.length)} rows (${errors.slice(0, 3).join(" ")})` : ""}.`);
  }

  function chooseVideo(file?: File) {
    if (!file) return;
    setError("");
    if (!/\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name) || file.size === 0 || file.size > 8 * 1024 ** 3) {
      setError("Choose a local MP4, WebM, MOV, M4V or MKV file under 8 GB.");
      return;
    }
    if (project.events.length && project.videoName && project.videoName !== file.name) {
      setNotice(`This project was coded on “${project.videoName}”. Tags are kept; check they line up with this file.`);
    }
    setDuration(0); setTime(0); stopQueue();
    setSource(file);
    setProject((p) => ({ ...p, videoName: file.name }));
  }

  /* ---------------- code window settings ---------------- */

  function setCode(i: number, fields: Partial<Code>) {
    const codes = project.codes.map((c, j) => (j === i ? { ...c, ...fields } : c));
    const key = fields.key?.toLowerCase();
    if (key && (reservedKeys.has(key) || codes.some((c, j) => j !== i && c.key.toLowerCase() === key))) {
      setError(`“${fields.key}” is reserved or already used. Press ? to see reserved keys.`);
      return;
    }
    if (fields.label !== undefined) {
      const old = project.codes[i].label, label = fields.label.trim();
      if (!label || codes.some((c, j) => j !== i && c.label === label)) return;
      setProject((p) => ({ ...p, codes: codes.map((c, j) => (j === i ? { ...c, label } : c)), events: p.events.map((e) => (e.category === old ? { ...e, category: label } : e)) }));
      return;
    }
    setError("");
    setProject((p) => ({ ...p, codes }));
  }

  function addCode() {
    const label = newCode.label.trim(), key = newCode.key.trim().toLowerCase();
    if (!label || project.codes.length >= 60 || project.codes.some((c) => c.label === label)) return;
    if (key && (reservedKeys.has(key) || project.codes.some((c) => c.key.toLowerCase() === key))) { setError(`“${key}” is reserved or already used.`); return; }
    setProject((p) => ({ ...p, codes: [...p.codes, { label: label.slice(0, 60), key, lead: newCode.lead, lag: newCode.lag, color: inks[p.codes.length % inks.length] }] }));
    setNewCode({ label: "", key: "", lead: 3, lag: 4 });
  }

  /* ---------------- render ---------------- */

  const shownMarks = active ? (visibleMarks(active.drawings, active.time, time, { frozen, editing: mode === "draw" }) as Mark[]) : [];
  const displayed = drag ? shownMarks.map((m) => (m.id === drag.id ? shiftMark(m, drag.dx, drag.dy) : m)) : shownMarks;
  const showOverlay = !!active && !focusAngle && (mode !== "none" || displayed.length > 0);
  const card = queue && queued && !frozen && time - queued.start < 2.2 && time >= queued.start - .5 ? queued : null;
  const summary = useMemo(() => summarize({ ...project, events: visible }), [project, visible]);
  const players = useMemo(() => playerSummary({ ...project, events: visible }).slice(0, 15), [project, visible]);
  const third = useMemo(() => thirds(visible), [visible]);
  const located = visible.filter((e) => e.location);
  const teamName = (s: Side) => (s ? project.teams[s].name || (s === "home" ? "Home" : "Away") : "");
  const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

  return (
    <div className="archive-page video-page">
      <header className="v-head">
        <div>
          <h1>Match studio</h1>
          <p>Code a match with hotkeys, draw on key moments, build playlists and export clips with your drawings burned in. Footage never leaves this device.</p>
        </div>
        <button className="v-help-btn" onClick={() => setHelp(true)} aria-haspopup="dialog">Keyboard shortcuts <kbd>?</kbd></button>
      </header>

      {!!error && <p role="alert" className="v-error">{error} <button onClick={() => setError("")} aria-label="Dismiss">×</button></p>}
      {!!notice && <p role="status" className="v-notice">{notice} <button onClick={() => setNotice("")} aria-label="Dismiss">×</button></p>}
      {restore && <p className="v-notice" role="status">
        Unsaved work found: “{restore.title || "Untitled"}”, {restore.events.length} tags.{" "}
        <button onClick={() => { setProject(restore); setRestore(null); }}>Restore</button>{" "}
        <button onClick={() => { localStorage.removeItem(AUTOSAVE); setRestore(null); }}>Discard</button>
      </p>}

      <section className="archive-card">
        <h2>Project</h2>
        <div className="archive-fields">
          <label>Project name<input maxLength={120} value={project.title} onChange={(e) => setProject({ ...project, title: e.target.value })} /></label>
          <label>Match reference<input maxLength={120} value={project.match} onChange={(e) => setProject({ ...project, match: e.target.value })} /></label>
          <label>Home team<span className="v-team"><input maxLength={60} value={project.teams.home.name} onChange={(e) => setProject({ ...project, teams: { ...project.teams, home: { ...project.teams.home, name: e.target.value } } })} />
            <input type="color" aria-label="Home colour" value={project.teams.home.color} onChange={(e) => setProject({ ...project, teams: { ...project.teams, home: { ...project.teams.home, color: e.target.value } } })} /></span></label>
          <label>Away team<span className="v-team"><input maxLength={60} value={project.teams.away.name} onChange={(e) => setProject({ ...project, teams: { ...project.teams, away: { ...project.teams.away, name: e.target.value } } })} />
            <input type="color" aria-label="Away colour" value={project.teams.away.color} onChange={(e) => setProject({ ...project, teams: { ...project.teams, away: { ...project.teams.away, color: e.target.value } } })} /></span></label>
        </div>
        <div className="archive-fields">
          <label>Match video<input type="file" accept=".mp4,.webm,.mov,.m4v,.mkv,video/*" onChange={(e) => chooseVideo(e.target.files?.[0])} /></label>
          <label>Open project<input type="file" accept=".json,application/json" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <label>Import tags (CSV)<input type="file" accept=".csv,text/csv" onChange={(e) => { void importCsv(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
        <div className="archive-actions">
          <button onClick={() => saveFile(JSON.stringify(projectSchema.parse(project), null, 2), `${slug(project.title || "scoutiq-project")}.json`, "application/json")}>Save project</button>
          <button disabled={!project.events.length} onClick={() => saveFile(eventsCsv(project), `${slug(project.title || "scoutiq")}-events.csv`, "text/csv;charset=utf-8")}>Export tags CSV</button>
          <button aria-pressed={live} onClick={() => setLive((v) => !v)}>● Live capture</button>
          <button onClick={() => { if (!project.events.length || window.confirm("Start a new project? Unsaved tags will be lost.")) { setProject(emptyProject() as Project); select(""); stopQueue(); localStorage.removeItem(AUTOSAVE); } }}>New project</button>
        </div>
      </section>

      {live && <LiveCapture codes={project.codes} teams={project.teams} onFinish={finishLive} onClose={() => setLive(false)} />}

      {url && <section className="archive-card v-studio" aria-labelledby="playback">
        <h2 id="playback" className="sr-only">Match video</h2>
        <div className="v-grid">
          <div className="v-main">
            <div ref={stage} className="video-stage">
              <div ref={frame} className="video-frame">
                <video ref={media} src={url} playsInline preload="auto"
                  onError={() => setError("This browser could not decode the video. MP4 (H.264) or WebM work everywhere.")}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    if (v.videoWidth && v.videoHeight) setAspect(v.videoWidth / v.videoHeight);
                    void resolveDuration(v).then((d) => {
                      if (!Number.isFinite(d) || d > 86400) { setError("This video has an unsupported duration."); return; }
                      setDuration(d);
                    });
                  }}
                  onTimeUpdate={(e) => { if (e.currentTarget.paused) setTime(e.currentTarget.currentTime); }}
                  onSeeked={(e) => setTime(e.currentTarget.currentTime)}
                  onPlay={() => { setPaused(false); if (!frozenRef.current) setMode("none"); }}
                  onPause={() => setPaused(true)}
                  onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
                  aria-label="Match video" />
                {showOverlay && active && <svg className={`video-marks ${mode !== "none" ? "editing" : ""} mode-${mode}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden
                  onPointerDown={onOverlayDown} onPointerMove={onOverlayMove} onPointerUp={onOverlayUp} onPointerCancel={() => setDraft(undefined)}>
                  <Marks marks={draft ? [...displayed, draft] : displayed} aspect={aspect} unit={unit} calibration={active.calibration} showCalibration={mode === "calibrate"} />
                </svg>}
              </div>
              <AngleVideos angles={project.angles} urls={angleUrls} main={media} focus={focusAngle} onFocus={setFocusAngle} />
              {card && <div className="v-card" aria-live="polite">
                <small>{queue!.index + 1} / {queue!.ids.length}</small>
                <strong>{card.category}{card.outcome === "success" ? " ✓" : card.outcome === "fail" ? " ✗" : ""}</strong>
                <span>{[card.side ? teamName(card.side) : card.team, card.player, formatTime(card.time)].filter(Boolean).join(" · ")}</span>
                {card.notes && !card.notes.startsWith("Auto-tag") && <p>{card.notes.slice(0, 160)}</p>}
              </div>}
              {queue && <div className="v-progress" aria-hidden>{queue.ids.map((id, i) => <i key={id} className={i < queue.index ? "done" : i === queue.index ? "now" : ""} />)}</div>}
              {queue && <div className="v-hud">
                <span>{queue.index + 1}/{queue.ids.length} · {queued?.category}{queued?.player ? ` · ${queued.player}` : ""}{frozen ? " · paused for drawing" : ""}</span>
                <button onClick={() => advance(-1)} aria-label="Previous clip">◀</button>
                <button onClick={() => advance(1)} aria-label="Next clip">▶</button>
                <button onClick={() => { stopQueue(); media.current?.pause(); }}>Stop</button>
              </div>}
              {exporting && <div className="v-export" role="status">
                Recording clips… {Math.round((exporting.done / Math.max(1, exporting.total)) * 100)}%
                <progress max={exporting.total} value={exporting.done} />
                <button onClick={() => abort.current?.abort()}>Cancel</button>
              </div>}
            </div>

            <div className="v-transport archive-actions">
              <button disabled={!available} onClick={() => (paused ? play() : media.current?.pause())} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶ Play" : "❚❚ Pause"}</button>
              <button disabled={!available} onClick={() => seek(time - 1 / fps)} title="Previous frame (,)">⏮ Frame</button>
              <button disabled={!available} onClick={() => seek(time + 1 / fps)} title="Next frame (.)">Frame ⏭</button>
              <button disabled={!available} onClick={() => { const t = neighbour(project.events, time, -1); if (t !== undefined) seek(t); }} title="Previous tag ([)">⇤ Tag</button>
              <button disabled={!available} onClick={() => { const t = neighbour(project.events, time, 1); if (t !== undefined) seek(t); }} title="Next tag (])">Tag ⇥</button>
              <span className="v-clock">{formatTime(time)} / {formatTime(duration)}</span>
              <label>Speed<select value={rate} onChange={(e) => { if (media.current) media.current.playbackRate = Number(e.target.value); }}>
                {[.1, .25, .5, .75, 1, 1.25, 1.5, 2, 4].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label>
              <label>FPS<select value={fps} onChange={(e) => setFps(Number(e.target.value))}>{[24, 25, 30, 50, 60].map((f) => <option key={f}>{f}</option>)}</select></label>
              <label>Zoom<select value={zoom} onChange={(e) => setZoom(Number(e.target.value))}>{[1, 2, 4, 8, 16, 32].map((z) => <option key={z} value={z}>{z}×</option>)}</select></label>
              <button disabled={!available} onClick={() => { void stage.current?.requestFullscreen().catch(() => setError("Fullscreen is unavailable.")); }}>Fullscreen</button>
            </div>
            <Timeline codes={project.codes} events={visible} duration={duration} time={time} zoom={zoom} selected={active?.id ?? ""} onSeek={(t) => seek(t, !paused)} onSelect={(id) => { stopQueue(); select(id); const e = project.events.find((x) => x.id === id); if (e) seek(e.time); }} />
          </div>

          <aside className="v-codes" aria-label="Code window">
            <div className="v-side" role="group" aria-label="Team for new tags">
              {(["home", "away", ""] as Side[]).map((s) => <button key={s || "none"} aria-pressed={nextSide === s} onClick={() => setNextSide(s)}
                style={s ? { borderColor: project.teams[s].color } : undefined}>{s ? teamName(s) : "No team"}{s && <kbd>{s[0].toUpperCase()}</kbd>}</button>)}
            </div>
            <div className="v-code-grid">
              {project.codes.map((c) => <button key={c.label} className="v-code" disabled={!available} onClick={() => tag(c)} style={{ borderLeftColor: c.color }}
                title={`${c.label}: ${c.lead}s before, ${c.lag}s after`}>
                <span>{c.label}</span>{c.key && <kbd>{c.key.toUpperCase()}</kbd>}
              </button>)}
            </div>
            <label className="v-check"><input type="checkbox" checked={pauseOnTag} onChange={(e) => setPauseOnTag(e.target.checked)} /> Pause after tagging</label>
          </aside>
        </div>
      </section>}

      {url && <section className="archive-card v-extras" aria-label="Camera angles and match events">
        <AnglePanel angles={project.angles} urls={angleUrls} onAdd={addAngle} onRelink={relinkAngle} onChange={changeAngle} onRemove={removeAngle} />
        <AutoTagPanel kickoffs={project.kickoffs} time={time} available={available}
          onKickoff={(half, value) => setProject((p) => ({ ...p, kickoffs: { ...p.kickoffs, [half]: value } }))} onCreate={createAutoTags} />
      </section>}

      {active && url && <section className="archive-card" aria-labelledby="tag-editor">
        <h2 id="tag-editor"><span className="v-chip" style={{ background: codeColor.get(active.category) }} /> {active.category} · {formatTime(active.time)}{active.side ? ` · ${teamName(active.side)}` : ""}</h2>
        <div className="v-editor">
          <div className="archive-fields">
            <label>Code<select value={active.category} onChange={(e) => update({ category: e.target.value })}>{project.codes.map((c) => <option key={c.label}>{c.label}</option>)}</select></label>
            <label>Team<select value={active.side} onChange={(e) => { const s = e.target.value as Side; update({ side: s, team: s ? project.teams[s].name : active.team }); }}>
              <option value="">—</option><option value="home">{teamName("home")}</option><option value="away">{teamName("away")}</option></select></label>
            <label>Outcome<select value={active.outcome} onChange={(e) => update({ outcome: e.target.value as Tag["outcome"] })}>
              <option value="">—</option><option value="success">Successful (S)</option><option value="fail">Unsuccessful (X)</option></select></label>
            <label>Player<input maxLength={100} value={active.player} onChange={(e) => update({ player: e.target.value })} /></label>
            <label>Clip start (s)<input type="number" step=".1" min={0} max={active.time} value={Number(active.start.toFixed(2))}
              onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v <= active.time) update({ start: v }); }} /></label>
            <label>Clip end (s)<input type="number" step=".1" min={active.time} value={active.end === null ? "" : Number(active.end.toFixed(2))} placeholder="none"
              onChange={(e) => { if (e.target.value === "") return update({ end: null }); const v = Number(e.target.value); if (Number.isFinite(v) && v > active.time && v <= duration) update({ end: v }); }} /></label>
            <label>Hold drawings (s)<input type="number" step=".5" min={0} max={15} value={active.freeze} onChange={(e) => { const v = Number(e.target.value); if (v >= 0 && v <= 15) update({ freeze: v }); }} /></label>
          </div>
          <label>Notes<textarea maxLength={2000} value={active.notes} onChange={(e) => update({ notes: e.target.value })} /></label>
          <div className="archive-actions">
            <button disabled={!available} onClick={() => startQueue([active.id])}>▶ Play clip</button>
            <button disabled={!available || time >= active.time} onClick={() => update({ start: time })}>Start = now</button>
            <button disabled={!available || time <= active.time} onClick={() => update({ end: time })}>End = now</button>
            <button disabled={!available || !canRecord || !!exporting} onClick={() => void exportVideo([active.id], `${active.category}-${formatTime(active.time)}`)}>Export clip video</button>
            <button className="v-danger" onClick={() => removeEvent(active.id)}>Delete tag</button>
          </div>
        </div>

        <div className="v-tools">
          <div className="archive-actions" role="toolbar" aria-label="Telestration">
            <button aria-pressed={mode === "draw"} disabled={!available} onClick={() => startMode("draw")}>{mode === "draw" ? "Finish drawing" : "✎ Draw (D)"}</button>
            <button aria-pressed={mode === "calibrate"} disabled={!available} onClick={() => startMode("calibrate")}>{mode === "calibrate" ? "Finish calibration" : "⌗ Calibrate pitch"}</button>
            <button aria-pressed={mode === "locate"} disabled={!available || !calibrationH} onClick={() => startMode("locate")} title={calibrationH ? "" : "Calibrate this frame first"}>⌖ Locate on pitch</button>
            <button disabled={!active.drawings.length} onClick={undoMark}>Undo (Z)</button>
            <button disabled={!redo.current.length} onClick={redoMark}>Redo</button>
            <button disabled={!active.drawings.length} onClick={() => { if (window.confirm("Remove every drawing on this tag?")) update({ drawings: [] }); }}>Clear</button>
          </div>
          {mode === "draw" && <div className="archive-actions v-palette">
            <div role="radiogroup" aria-label="Tool" className="v-kinds">
              {(markKinds as Mark["kind"][]).map((k) => <button key={k} role="radio" aria-checked={kind === k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}
            </div>
            <div className="v-inks" role="radiogroup" aria-label="Colour">
              {inks.map((c) => <button key={c} role="radio" aria-checked={ink === c} aria-label={c} className="v-ink" style={{ background: c }} onClick={() => setInk(c)} />)}
              <input type="color" aria-label="Custom colour" value={ink} onChange={(e) => setInk(e.target.value)} />
            </div>
            <button aria-pressed={moving} onClick={() => setMoving((m) => !m)} title="Drag a drawing; away from the tagged moment this records a keyframe">✥ Move / keyframe</button>
            <label>Weight<select value={width} onChange={(e) => setWidth(Number(e.target.value))}>{[[.3, "Thin"], [.55, "Normal"], [.9, "Bold"], [1.4, "Heavy"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            {kind === "Text" && <label>Label<input maxLength={80} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Press trigger" /></label>}
            <p className="v-hint">{moving ? "Drag a drawing. Step through the clip (, and .) and drag again to add keyframes." : kind === "Spotlight" ? "Click a player's feet and drag to size the spotlight." : kind === "Freehand" || kind === "Zone" ? "Drag to draw." : kind === "Text" ? "Click where the label goes." : kind === "Distance" ? "Drag between two points. Calibrate this frame to see metres." : "Drag on the video."}</p>
          </div>}
          {mode === "calibrate" && <div className="archive-actions v-palette">
            <label>Next landmark<select value={landmark} onChange={(e) => setLandmark(Number(e.target.value))}>
              {landmarks.map((l, i) => <option key={l.name} value={i}>{active.calibration?.pairs.some((p) => p.landmark === l.name) ? "✓ " : ""}{l.name}</option>)}</select></label>
            <label>Pitch length (m)<input type="number" min={60} max={130} value={project.pitch.length} onChange={(e) => { const v = Number(e.target.value); if (v >= 60 && v <= 130) setProject({ ...project, pitch: { ...project.pitch, length: v } }); }} /></label>
            <label>Pitch width (m)<input type="number" min={40} max={100} value={project.pitch.width} onChange={(e) => { const v = Number(e.target.value); if (v >= 40 && v <= 100) setProject({ ...project, pitch: { ...project.pitch, width: v } }); }} /></label>
            <button disabled={!active.calibration?.pairs.length} onClick={() => update({ calibration: null })}>Reset calibration</button>
            <p className="v-hint">
              Click the selected landmark on the frame. {active.calibration?.pairs.length ?? 0} of at least 4 placed (spread them out; 5+ lets ScoutIQ report the error).{" "}
              {calibrationH ? (rms !== null && (active.calibration?.pairs.length ?? 0) > 4 ? `Fit error ≈ ${rms.toFixed(2)} m.` : "Calibrated.") : (active.calibration?.pairs.length ?? 0) >= 4 ? "These points are degenerate; move one." : ""}
              {" "}Calibration applies to this frame only: a camera pan or zoom needs a new one.
            </p>
          </div>}
          <MarkPanel marks={active.drawings} selected={markSel} rel={time - active.time} clip={[active.start - active.time, playbackEnd(active) - active.time]}
            tracking={tracking} onSelect={setMarkSel} onChange={updateMark}
            onRemove={(id) => { update({ drawings: active.drawings.filter((m) => m.id !== id) }); if (markSel === id) setMarkSel(""); }}
            onTrack={(id) => void runTrack(id)} onCancelTrack={() => trackAbort.current?.abort()} />
          {mode === "locate" && <p className="v-hint">Click the {locateStep === "location" ? "player's feet where the action starts" : "point where the action ends (e.g. pass receiver)"} on the video.</p>}
        </div>

        <div className="v-loc">
          <Pitch label="Event location. Click to set the start, then the end." onPick={(p) => {
            if (!active.location || active.target) update({ location: p, target: null }); else update({ target: p });
          }}>
            {active.location && <PitchEvent at={active.location} to={active.target} color={active.side ? project.teams[active.side].color : "#ffd67c"} outcome={active.outcome} />}
          </Pitch>
          <p className="v-hint">Click the pitch to set where it happened, then click again for where it ended. Attack is left → right for both teams.{" "}
            {active.location && <button onClick={() => update({ location: null, target: null })}>Clear location</button>}</p>
        </div>
      </section>}

      <section className="archive-card" aria-labelledby="clips">
        <h2 id="clips">Clips &amp; playlists</h2>
        <div className="archive-fields">
          <label>Code<select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}><option value="">All codes</option>{project.codes.map((c) => <option key={c.label}>{c.label}</option>)}</select></label>
          <label>Team<select value={filters.side} onChange={(e) => setFilters({ ...filters, side: e.target.value })}><option value="">Both</option><option value="home">{teamName("home")}</option><option value="away">{teamName("away")}</option></select></label>
          <label>Outcome<select value={filters.outcome} onChange={(e) => setFilters({ ...filters, outcome: e.target.value })}><option value="">Any</option><option value="success">Successful</option><option value="fail">Unsuccessful</option></select></label>
          <label>Search<input value={filters.query} maxLength={80} placeholder="Player, note…" onChange={(e) => setFilters({ ...filters, query: e.target.value })} /></label>
        </div>
        <div className="archive-actions">
          <button disabled={!available || !visible.length} onClick={() => startQueue(visible.map((e) => e.id))}>▶ Play {visible.length} clips</button>
          <button disabled={!available || !visible.length} onClick={() => { startQueue(visible.map((e) => e.id)); void stage.current?.requestFullscreen().catch(() => {}); }}>Present fullscreen</button>
          <button disabled={!available || !visible.length || !canRecord || !!exporting} onClick={() => void exportVideo(visible.map((e) => e.id), `${project.title || "clips"}-${filters.category || "all"}`)}>Export as one video</button>
          <label className="v-check"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> Captions in export</label>
          <label>Playlist name<input value={playlistName} maxLength={80} onChange={(e) => setPlaylistName(e.target.value)} placeholder="e.g. Pressing triggers" /></label>
          <button disabled={!visible.length} onClick={savePlaylist}>Save as playlist</button>
        </div>
        {!canRecord && <p className="v-hint">Video export needs a browser with MediaRecorder (current Chrome, Edge, Firefox or Safari).</p>}
        {!!project.playlists.length && <ul className="v-playlists">
          {project.playlists.map((l) => <li key={l.id}>
            <strong>{l.name}</strong> <span>{l.eventIds.length} clips</span>
            <button disabled={!available} onClick={() => startQueue(l.eventIds)}>Play</button>
            <button disabled={!available || !canRecord || !!exporting} onClick={() => void exportVideo(l.eventIds, l.name)}>Export video</button>
            <button onClick={() => setProject((p) => ({ ...p, playlists: p.playlists.filter((x) => x.id !== l.id) }))}>Delete</button>
          </li>)}
        </ul>}
        {!visible.length ? <p>{project.events.length ? "No tags match these filters." : "Open a video and press a code (or its hotkey) to start tagging."}</p> :
          <div className="archive-table v-list"><table>
            <thead><tr><th>Time</th><th>Code</th><th>Team</th><th>Player</th><th>Outcome</th><th>Clip</th><th>Drawings</th></tr></thead>
            <tbody>{visible.map((e) => <tr key={e.id} aria-selected={active?.id === e.id} onClick={() => { stopQueue(); select(e.id); seek(e.time); }}>
              <td><button className="v-link" onClick={(ev) => { ev.stopPropagation(); stopQueue(); select(e.id); seek(e.time); }}>{formatTime(e.time)}</button></td>
              <td><span className="v-chip" style={{ background: codeColor.get(e.category) }} />{e.category}</td>
              <td>{e.side ? teamName(e.side) : e.team}</td><td>{e.player}</td>
              <td>{e.outcome === "success" ? "✓" : e.outcome === "fail" ? "✗" : ""}</td>
              <td>{formatTime(e.start)}–{formatTime(playbackEnd(e))}</td><td>{e.drawings.length || ""}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>

      {!!project.events.length && <section className="archive-card v-report" aria-labelledby="report">
        <div className="v-report-head">
          <h2 id="report">Match report{filters.category || filters.side || filters.outcome || filters.query ? " (filtered)" : ""}</h2>
          <button onClick={() => window.print()}>Print / save PDF</button>
        </div>
        <p className="v-hint">{project.title || "Untitled"}{project.match ? ` · ${project.match}` : ""} · {visible.length} tagged events. Counts come only from your manual tags.</p>
        <div className="v-report-grid">
          <div className="archive-table"><table>
            <caption>Events by code</caption>
            <thead><tr><th>Code</th><th>{teamName("home")}</th><th>{teamName("away")}</th><th>Total</th><th>Success</th></tr></thead>
            <tbody>{summary.map((r) => <tr key={r.category}><td><span className="v-chip" style={{ background: codeColor.get(r.category) }} />{r.category}</td><td>{r.home}</td><td>{r.away}</td><td>{r.total}</td><td>{pct(r.successRate)}</td></tr>)}</tbody>
          </table></div>
          <figure>
            <Pitch label="Tagged event locations">
              {located.map((e) => <PitchEvent key={e.id} at={e.location!} to={e.target} color={e.side ? project.teams[e.side].color : "#ffd67c"} outcome={e.outcome} title={`${e.category} ${formatTime(e.time)} ${e.player}`} />)}
            </Pitch>
            <figcaption className="v-hint">{located.length} of {visible.length} events have a location. Filled = successful or unrated, hollow/dashed = unsuccessful.</figcaption>
            {(["home", "away"] as const).map((s) => {
              const total = third[s].reduce((a, b) => a + b, 0);
              return total ? <div key={s} className="v-thirds"><span>{teamName(s)}</span>{["Defensive", "Middle", "Final"].map((n, i) => <span key={n} style={{ flex: Math.max(third[s][i], .2), background: project.teams[s].color }}>{n} {Math.round((third[s][i] / total) * 100)}%</span>)}</div> : null;
            })}
          </figure>
          {!!players.length && <div className="archive-table"><table>
            <caption>Players</caption>
            <thead><tr><th>Player</th><th>Team</th><th>Events</th><th>Success</th><th>Most frequent</th></tr></thead>
            <tbody>{players.map((p) => <tr key={p.player}><td>{p.player}</td><td>{teamName(p.side as Side)}</td><td>{p.total}</td><td>{pct(p.success + p.fail ? p.success / (p.success + p.fail) : null)}</td>
              <td>{Object.entries(p.categories as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} (${v})`).join(", ")}</td></tr>)}</tbody>
          </table></div>}
        </div>
      </section>}

      <details className="archive-card">
        <summary><h2>Code window settings</h2></summary>
        <p className="v-hint">Lead and lag set how much video each tag keeps before and after the moment you pressed the key.</p>
        <div className="archive-table"><table>
          <thead><tr><th>Code</th><th>Key</th><th>Lead (s)</th><th>Lag (s)</th><th>Colour</th><th /></tr></thead>
          <tbody>{project.codes.map((c, i) => <tr key={c.label + i}>
            <td><input defaultValue={c.label} maxLength={60} aria-label="Code name" onBlur={(e) => { if (e.target.value.trim() !== c.label) setCode(i, { label: e.target.value }); }} /></td>
            <td><input value={c.key} maxLength={1} size={2} aria-label={`${c.label} hotkey`} onChange={(e) => setCode(i, { key: e.target.value.toLowerCase() })} /></td>
            <td><input type="number" min={0} max={60} value={c.lead} aria-label={`${c.label} lead`} onChange={(e) => { const v = Number(e.target.value); if (v >= 0 && v <= 60) setCode(i, { lead: v }); }} /></td>
            <td><input type="number" min={0} max={120} value={c.lag} aria-label={`${c.label} lag`} onChange={(e) => { const v = Number(e.target.value); if (v >= 0 && v <= 120) setCode(i, { lag: v }); }} /></td>
            <td><input type="color" value={c.color} aria-label={`${c.label} colour`} onChange={(e) => setCode(i, { color: e.target.value })} /></td>
            <td><button disabled={project.codes.length <= 1 || project.events.some((e) => e.category === c.label)} title="Codes in use cannot be removed"
              onClick={() => setProject((p) => ({ ...p, codes: p.codes.filter((_, j) => j !== i) }))}>Remove</button></td>
          </tr>)}</tbody>
        </table></div>
        <form className="archive-actions" onSubmit={(e) => { e.preventDefault(); addCode(); }}>
          <label>New code<input value={newCode.label} maxLength={60} onChange={(e) => setNewCode({ ...newCode, label: e.target.value })} /></label>
          <label>Key<input value={newCode.key} maxLength={1} size={2} onChange={(e) => setNewCode({ ...newCode, key: e.target.value })} /></label>
          <label>Lead<input type="number" min={0} max={60} value={newCode.lead} onChange={(e) => setNewCode({ ...newCode, lead: Number(e.target.value) })} /></label>
          <label>Lag<input type="number" min={0} max={120} value={newCode.lag} onChange={(e) => setNewCode({ ...newCode, lag: Number(e.target.value) })} /></label>
          <button disabled={!newCode.label.trim() || project.codes.length >= 60}>Add code</button>
        </form>
      </details>

      {help && <div className="v-dialog" role="dialog" aria-modal="true" aria-labelledby="keys" onClick={() => setHelp(false)}>
        <div onClick={(e) => e.stopPropagation()}>
          <h2 id="keys">Keyboard shortcuts</h2>
          <dl>
            {[["Space", "Play / pause"], ["J / K / L", "Back 5 s / pause / play faster"], ["← / →", "Seek 5 s (Shift: 1 s)"], [", / .", "Previous / next frame"],
              ["[ / ]", "Previous / next tag (or clip in a playlist)"], ["Code keys", "Tag with that code (see code window)"], ["H / A", "Home / away for the next and selected tag"],
              ["S / X", "Mark selected tag successful / unsuccessful"], ["D", "Draw on selected tag"], ["Z", "Undo last drawing"], ["F", "Fullscreen"],
              ["Delete", "Delete selected tag"], ["Move tool", "Drag drawings at different moments to animate them"], ["Esc", "Stop playlist or drawing"], ["?", "This panel"]].map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}
          </dl>
          <button onClick={() => setHelp(false)} autoFocus>Close</button>
        </div>
      </div>}
    </div>
  );
}
