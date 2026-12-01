"use client";

import { useEffect, useRef, useState } from "react";
import { recordingType } from "../../lib/clip-export";
import { codeForKey, formatTime } from "../../lib/video-project.mjs";

type Side = "home" | "away" | "";
export type LiveCode = { label: string; key: string; color: string };
export type LiveTag = { label: string; time: number; side: Side };

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * Record a connected camera (or capture card) locally while tagging with the code window.
 * Tag times are measured from the start of the recording, so they line up with the file
 * that is handed back when recording stops. Nothing is uploaded.
 */
export function LiveCapture({ codes, teams, onFinish, onClose }: {
  codes: LiveCode[];
  teams: { home: { name: string; color: string }; away: { name: string; color: string } };
  onFinish: (file: File, tags: LiveTag[]) => void;
  onClose: () => void;
}) {
  const preview = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const pausedFor = useRef(0);
  const pausedAt = useRef(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState("");
  const [audio, setAudio] = useState(true);
  const [state, setState] = useState<"idle" | "recording" | "paused">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [side, setSide] = useState<Side>("home");
  const [tags, setTags] = useState<LiveTag[]>([]);
  const [error, setError] = useState("");
  const type = typeof window !== "undefined" ? recordingType() : null;

  const clock = () => (state === "idle" ? 0 : ((state === "paused" ? pausedAt.current : performance.now()) - started.current - pausedFor.current) / 1000);

  async function open(deviceId = device, withAudio = audio) {
    setError("");
    stream?.getTracks().forEach((t) => t.stop());
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: withAudio,
      });
      setStream(next);
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
      setDevices(list);
      if (!deviceId) setDevice(next.getVideoTracks()[0]?.getSettings().deviceId ?? "");
    } catch {
      setError("Camera access was blocked or no camera is connected. Allow camera access in the browser and try again.");
    }
  }

  useEffect(() => {
    if (preview.current) preview.current.srcObject = stream;
  }, [stream]);
  useEffect(() => () => { stream?.getTracks().forEach((t) => t.stop()); }, [stream]);

  useEffect(() => {
    if (state !== "recording") return;
    const id = window.setInterval(() => setElapsed(clock()), 200);
    return () => window.clearInterval(id);
  });

  function start() {
    if (!stream || !type) return;
    chunks.current = [];
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
    rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
    rec.start(1000);
    recorder.current = rec;
    started.current = performance.now();
    pausedFor.current = 0;
    setTags([]);
    setState("recording");
  }

  function togglePause() {
    const rec = recorder.current;
    if (!rec) return;
    if (state === "recording") { rec.pause(); pausedAt.current = performance.now(); setState("paused"); }
    else if (state === "paused") { rec.resume(); pausedFor.current += performance.now() - pausedAt.current; setState("recording"); }
  }

  function stop() {
    const rec = recorder.current;
    if (!rec || !type) return;
    rec.onstop = () => {
      const ext = type.startsWith("video/mp4") ? "mp4" : "webm";
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      const file = new File(chunks.current, `live-${stamp}.${ext}`, { type: type.split(";")[0] });
      stream?.getTracks().forEach((t) => t.stop());
      setStream(null);
      onFinish(file, tags);
    };
    rec.stop();
    recorder.current = null;
    setState("idle");
  }

  function tag(label: string) {
    if (state !== "recording") return;
    setTags((list) => [...list, { label, time: clock(), side }].slice(-2000));
  }

  const handler = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKey = (e: KeyboardEvent) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "h") { setSide("home"); return; }
    if (key === "a") { setSide("away"); return; }
    if (key === " " && state !== "idle") { e.preventDefault(); togglePause(); return; }
    const code = codeForKey(codes, key) as LiveCode | undefined;
    if (code) { e.preventDefault(); tag(code.label); }
  };
  useEffect(() => { handler.current = onKey; });
  useEffect(() => {
    const h = (e: KeyboardEvent) => handler.current(e);
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, []);

  return (
    <section className="archive-card v-live" aria-labelledby="live-title">
      <div className="v-live-head">
        <h2 id="live-title"><span className={`v-rec ${state}`} aria-hidden /> Live capture</h2>
        <button onClick={() => { if (state === "idle" || window.confirm("Stop without keeping this recording?")) { recorder.current?.stop(); stream?.getTracks().forEach((t) => t.stop()); onClose(); } }}>Close</button>
      </div>
      {!type && <p className="v-error">This browser cannot record video. Use a current Chrome, Edge, Firefox or Safari.</p>}
      {!!error && <p className="v-error" role="alert">{error}</p>}
      <div className="v-live-grid">
        <div className="v-live-stage">
          <video ref={preview} autoPlay muted playsInline aria-label="Camera preview" />
          {!stream && <button className="v-live-open" onClick={() => void open()}>Connect camera</button>}
          {state !== "idle" && <span className="v-live-clock">{state === "paused" ? "❚❚ " : "● "}{formatTime(elapsed)}</span>}
        </div>
        <div className="v-live-side">
          <div className="archive-fields">
            <label>Camera<select value={device} disabled={state !== "idle"} onChange={(e) => { setDevice(e.target.value); void open(e.target.value); }}>
              {devices.length ? devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>) : <option value="">Default camera</option>}
            </select></label>
            <label className="v-check"><input type="checkbox" checked={audio} disabled={state !== "idle"} onChange={(e) => { setAudio(e.target.checked); if (stream) void open(device, e.target.checked); }} /> Record sound</label>
          </div>
          <div className="archive-actions">
            {state === "idle" ? <button className="v-rec-btn" disabled={!stream || !type} onClick={start}>● Start recording</button> : <>
              <button onClick={togglePause}>{state === "paused" ? "Resume" : "Pause"} (Space)</button>
              <button className="v-rec-btn" onClick={stop}>■ Stop &amp; open in studio</button>
            </>}
          </div>
          <div className="v-side" role="group" aria-label="Team for live tags">
            {(["home", "away", ""] as Side[]).map((s) => <button key={s || "none"} aria-pressed={side === s} onClick={() => setSide(s)} style={s ? { borderColor: teams[s].color } : undefined}>
              {s ? teams[s].name : "No team"}{s && <kbd>{s[0].toUpperCase()}</kbd>}</button>)}
          </div>
          <div className="v-code-grid">
            {codes.map((c) => <button key={c.label} className="v-code" disabled={state !== "recording"} onClick={() => tag(c.label)} style={{ borderLeftColor: c.color }}>
              <span>{c.label}</span>{c.key && <kbd>{c.key.toUpperCase()}</kbd>}</button>)}
          </div>
          <ol className="v-live-tags" aria-label="Live tags">
            {tags.slice(-8).reverse().map((t, i) => <li key={tags.length - i}>{formatTime(t.time)} · {t.label}{t.side ? ` · ${teams[t.side].name}` : ""}</li>)}
          </ol>
          <p className="v-hint">{tags.length} tags. Tag with the code keys while recording; H/A switch team. The recording stays on this device and opens in the studio with every tag when you stop.</p>
        </div>
      </div>
    </section>
  );
}
