import { drawMarks, type Mark, type Calibration } from "../components/video/marks";
import { visibleMarks } from "./video-project.mjs";

export type ExportItem = { start: number; end: number; time: number; freeze: number; marks: Mark[]; calibration: Calibration | null; caption: string };

/** Pick a container the browser can record. WebM in Chromium/Firefox, MP4 in Safari. */
export function recordingType() {
  if (typeof MediaRecorder === "undefined") return null;
  const options = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4;codecs=avc1", "video/mp4"];
  return options.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;
}

function seek(video: HTMLVideoElement, t: number) {
  return new Promise<void>((resolve) => {
    if (Math.abs(video.currentTime - t) < 0.01) return resolve();
    const done = () => { video.removeEventListener("seeked", done); resolve(); };
    video.addEventListener("seeked", done);
    video.currentTime = t;
  });
}

const wait = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  const id = window.setTimeout(resolve, ms);
  signal.addEventListener("abort", () => { window.clearTimeout(id); resolve(); }, { once: true });
});

/**
 * Re-record clips in real time through a canvas so drawings are burned in.
 * Runs entirely in the browser: the footage never leaves the device and no encoder licence is needed.
 */
export async function exportClips(video: HTMLVideoElement, items: ExportItem[], opts: {
  signal: AbortSignal; onProgress: (done: number, total: number) => void; captions: boolean;
}): Promise<{ blob: Blob; extension: string } | null> {
  const type = recordingType();
  if (!type || !items.length) return null;
  const W = video.videoWidth || 1280, H = video.videoHeight || 720;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const stream = canvas.captureStream(30);
  const source = video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream };
  try {
    const audio = (source.captureStream ?? source.mozCaptureStream)?.call(source).getAudioTracks() ?? [];
    for (const track of audio) stream.addTrack(track);
  } catch { /* audio is optional */ }

  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

  const total = items.reduce((s, i) => s + (i.end - i.start) + (i.marks.length ? i.freeze : 0), 0);
  let elapsed = 0;
  let current: ExportItem | null = null, frozen = false;
  let raf = 0;
  const paint = () => {
    ctx.drawImage(video, 0, 0, W, H);
    if (current) {
      const marks = visibleMarks(current.marks, current.time, video.currentTime, { frozen }) as Mark[];
      if (marks.length) drawMarks(ctx, marks, W, H, current.calibration);
    }
    if (current && opts.captions && current.caption) {
      const size = Math.round(H / 26);
      ctx.font = `700 ${size}px system-ui, sans-serif`; ctx.textBaseline = "top"; ctx.textAlign = "left";
      const w = ctx.measureText(current.caption).width;
      ctx.fillStyle = "rgba(10,20,30,.72)"; ctx.fillRect(size * .6, size * .6, w + size, size * 1.6);
      ctx.fillStyle = "#fff"; ctx.fillText(current.caption, size * 1.1, size * .9);
    }
    raf = requestAnimationFrame(paint);
  };

  const rate = video.playbackRate;
  video.playbackRate = 1;
  video.pause();
  await seek(video, items[0].start);
  recorder.start(1000);
  paint();
  try {
    for (const item of items) {
      if (opts.signal.aborted) break;
      current = item; frozen = false;
      recorder.pause();
      await seek(video, item.start);
      recorder.resume();
      let froze = !item.marks.length || item.freeze <= 0;
      await video.play();
      await new Promise<void>((resolve) => {
        const tick = () => {
          if (opts.signal.aborted) return resolve();
          opts.onProgress(elapsed + (video.currentTime - item.start), total);
          if (!froze && video.currentTime >= item.time) {
            froze = true; video.pause(); frozen = true;
            void wait(item.freeze * 1000, opts.signal).then(() => {
              frozen = false; elapsed += item.freeze;
              if (opts.signal.aborted) return resolve();
              void video.play();
              if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
            });
            return;
          }
          if (video.currentTime >= item.end || video.ended) { video.pause(); return resolve(); }
          if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick); else requestAnimationFrame(tick);
        };
        tick();
      });
      elapsed += item.end - item.start;
    }
  } finally {
    video.pause();
    cancelAnimationFrame(raf);
    if (recorder.state !== "inactive") recorder.stop();
    await stopped;
    video.playbackRate = rate;
    stream.getTracks().forEach((t) => { if (t.kind === "video") t.stop(); });
  }
  if (opts.signal.aborted) return null;
  opts.onProgress(total, total);
  return { blob: new Blob(chunks, { type: type.split(";")[0] }), extension: type.startsWith("video/mp4") ? "mp4" : "webm" };
}

/**
 * Browser-recorded WebM files (live capture, exports) carry no duration until they are
 * scanned, so `duration` reads Infinity. Seeking far past the end makes the browser
 * compute it; then return to the start. Resolves with the finite duration, or NaN.
 */
export function resolveDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration)) return Promise.resolve(video.duration);
  return new Promise((resolve) => {
    const done = () => {
      if (!Number.isFinite(video.duration)) return;
      video.removeEventListener("durationchange", done);
      window.clearTimeout(timer);
      video.currentTime = 0;
      resolve(video.duration);
    };
    const timer = window.setTimeout(() => { video.removeEventListener("durationchange", done); resolve(NaN); }, 15000);
    video.addEventListener("durationchange", done);
    video.currentTime = 1e101;
  });
}
