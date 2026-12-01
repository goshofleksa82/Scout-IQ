/**
 * Single-target template tracking on grayscale frames (normalized cross-correlation).
 * Pure functions so they can be unit-tested without a browser.
 *
 * It follows one player-sized patch frame to frame. It is not a detector: occlusions,
 * camera cuts and players crossing can make it drift or stop, so results are keyframes
 * a scout reviews and corrects.
 */

/** RGBA bytes -> luminance (0-255) as Float32Array. */
export function toGray(rgba, width, height) {
  const out = new Float32Array(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = rgba[j] * .299 + rgba[j + 1] * .587 + rgba[j + 2] * .114;
  return out;
}

/** Copy a (2r+1)x(2r+1) patch centred on (cx, cy); null when it leaves the frame. */
export function patch(gray, width, height, cx, cy, r) {
  const x0 = Math.round(cx) - r, y0 = Math.round(cy) - r, size = 2 * r + 1;
  if (x0 < 0 || y0 < 0 || x0 + size > width || y0 + size > height) return null;
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) out.set(gray.subarray((y0 + y) * width + x0, (y0 + y) * width + x0 + size), y * size);
  return out;
}

function stats(values) {
  let sum = 0, sq = 0;
  for (const v of values) { sum += v; sq += v * v; }
  const mean = sum / values.length;
  return { mean, sd: Math.sqrt(Math.max(sq / values.length - mean * mean, 1e-6)) };
}

/** Normalized cross-correlation (-1..1) between a template and the patch at (cx, cy). */
export function ncc(gray, width, height, template, r, cx, cy) {
  const size = 2 * r + 1, x0 = cx - r, y0 = cy - r;
  if (x0 < 0 || y0 < 0 || x0 + size > width || y0 + size > height) return -1;
  const t = stats(template);
  let sum = 0, sq = 0, cross = 0;
  for (let y = 0; y < size; y++) {
    const row = (y0 + y) * width + x0, trow = y * size;
    for (let x = 0; x < size; x++) {
      const v = gray[row + x], w = template[trow + x];
      sum += v; sq += v * v; cross += v * w;
    }
  }
  const n = size * size, mean = sum / n, sd = Math.sqrt(Math.max(sq / n - mean * mean, 1e-6));
  return (cross / n - mean * t.mean) / (sd * t.sd);
}

/**
 * Search a window of ±`search` pixels around (cx, cy) for the template.
 * Coarse pass every 2 px, then refine at 1 px around the best coarse match.
 */
export function locate(gray, width, height, template, r, cx, cy, search) {
  let best = { x: Math.round(cx), y: Math.round(cy), score: -2 };
  const scan = (x0, y0, reach, step) => {
    for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) {
      const x = x0 + dx, y = y0 + dy, score = ncc(gray, width, height, template, r, x, y);
      if (score > best.score) best = { x, y, score };
    }
  };
  scan(Math.round(cx), Math.round(cy), search, 2);
  scan(best.x, best.y, 2, 1);
  return best;
}

/** Blend the template toward the latest appearance so slow pose/lighting changes are followed. */
export function adapt(template, fresh, rate = .15) {
  const out = new Float32Array(template.length);
  for (let i = 0; i < out.length; i++) out[i] = template[i] * (1 - rate) + fresh[i] * rate;
  return out;
}

/**
 * Track through a sequence of grayscale frames starting from (cx, cy) in frame 0.
 * Returns one position per frame until the match score falls below `minScore`.
 */
export function trackFrames(frames, width, height, start, { r = 8, search = 14, minScore = .45 } = {}) {
  let template = patch(frames[0], width, height, start.x, start.y, r);
  if (!template) return [];
  const path = [{ x: Math.round(start.x), y: Math.round(start.y), score: 1 }];
  for (let i = 1; i < frames.length; i++) {
    const prev = path[path.length - 1];
    const hit = locate(frames[i], width, height, template, r, prev.x, prev.y, search);
    if (hit.score < minScore) break;
    path.push(hit);
    const fresh = patch(frames[i], width, height, hit.x, hit.y, r);
    if (fresh && hit.score > .7) template = adapt(template, fresh);
  }
  return path;
}
