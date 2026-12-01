import { adapt, locate, patch, toGray } from "./tracking.mjs";
import type { Mark } from "../components/video/marks";

type Key = Mark["keys"][number];

function seekTo(video: HTMLVideoElement, t: number) {
  return new Promise<void>((resolve) => {
    const done = () => { video.removeEventListener("seeked", done); resolve(); };
    video.addEventListener("seeked", done);
    video.currentTime = t;
  });
}

/**
 * Follow the player under a spotlight (or any mark anchored at `mark.a`) through a clip.
 * Runs in the browser on a downscaled copy of each sampled frame; nothing is uploaded.
 * Returns keyframes relative to the tag moment, forward to `end` and backward to `start`,
 * stopping in each direction where the match is lost.
 */
export async function trackMark(video: HTMLVideoElement, mark: Mark, tagTime: number, start: number, end: number, opts: {
  signal: AbortSignal; onProgress: (done: number, total: number) => void; rate?: number;
}): Promise<{ keys: Key[]; lostForward: boolean; lostBackward: boolean }> {
  const step = 1 / (opts.rate ?? 10);
  const W = 360, H = Math.max(120, Math.round(W * (video.videoHeight || 9) / (video.videoWidth || 16)));
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const grab = () => { ctx.drawImage(video, 0, 0, W, H); return toGray(ctx.getImageData(0, 0, W, H).data, W, H); };

  // Template around the player's body, just above the spotlight's centre (the feet).
  const radiusPct = Math.max(1.2, Math.hypot(mark.b.x - mark.a.x, mark.b.y - mark.a.y));
  const R = Math.max(5, Math.min(22, Math.round(radiusPct / 100 * W * .9)));
  const feet = { x: mark.a.x / 100 * W, y: mark.a.y / 100 * H };
  const offsetY = R;
  const b = { x: mark.b.x - mark.a.x, y: mark.b.y - mark.a.y };
  const toKey = (t: number, x: number, y: number): Key => {
    const a = { x: Math.round(Math.min(100, Math.max(0, x / W * 100)) * 100) / 100, y: Math.round(Math.min(100, Math.max(0, (y + offsetY) / H * 100)) * 100) / 100 };
    return { t: Math.round((t - tagTime) * 1000) / 1000, a, b: { x: Math.min(100, Math.max(0, a.x + b.x)), y: Math.min(100, Math.max(0, a.y + b.y)) } };
  };

  const original = video.currentTime, wasPaused = video.paused;
  video.pause();
  const forward = Math.max(0, Math.floor((end - tagTime) / step)), backward = Math.max(0, Math.floor((tagTime - start) / step));
  const total = forward + backward + 1;
  let done = 0;
  const keys: Key[] = [];
  let lostForward = false, lostBackward = false;
  try {
    await seekTo(video, tagTime);
    const first = grab();
    const centre = { x: Math.round(feet.x), y: Math.round(feet.y - offsetY) };
    const base = patch(first, W, H, centre.x, centre.y, R);
    if (!base) throw new Error("The player is too close to the edge of the frame to track.");
    keys.push(toKey(tagTime, centre.x, centre.y));
    opts.onProgress(++done, total);
    for (const [dir, count] of [[1, forward], [-1, backward]] as const) {
      let template = base, prev = centre;
      for (let i = 1; i <= count; i++) {
        if (opts.signal.aborted) return { keys: [], lostForward, lostBackward };
        const t = tagTime + dir * i * step;
        await seekTo(video, t);
        const gray = grab();
        const hit = locate(gray, W, H, template, R, prev.x, prev.y, Math.round(R * 1.6));
        if (hit.score < .45) { if (dir > 0) lostForward = true; else lostBackward = true; done += count - i + 1; opts.onProgress(done, total); break; }
        prev = { x: hit.x, y: hit.y };
        keys.push(toKey(t, hit.x, hit.y));
        const fresh = patch(gray, W, H, hit.x, hit.y, R);
        if (fresh && hit.score > .7) template = adapt(template, fresh);
        opts.onProgress(++done, total);
      }
    }
  } finally {
    await seekTo(video, original);
    if (!wasPaused) void video.play().catch(() => {});
  }
  keys.sort((p, q) => p.t - q.t);
  return { keys, lostForward, lostBackward };
}
