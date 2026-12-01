import { z } from "zod";

/* Positions are pitch percent: x along the length (home attacks left → right), y across the width. */
export const formations = {
  "4-3-3": [[4, 50], [20, 15], [18, 38], [18, 62], [20, 85], [33, 30], [30, 50], [33, 70], [45, 15], [47, 50], [45, 85]],
  "4-4-2": [[4, 50], [20, 15], [18, 38], [18, 62], [20, 85], [33, 15], [32, 40], [32, 60], [33, 85], [46, 38], [46, 62]],
  "4-2-3-1": [[4, 50], [20, 15], [18, 38], [18, 62], [20, 85], [29, 40], [29, 60], [38, 18], [39, 50], [38, 82], [47, 50]],
  "3-5-2": [[4, 50], [18, 28], [17, 50], [18, 72], [32, 10], [30, 35], [28, 50], [30, 65], [32, 90], [46, 38], [46, 62]],
  "3-4-3": [[4, 50], [18, 28], [17, 50], [18, 72], [32, 12], [30, 40], [30, 60], [32, 88], [44, 18], [47, 50], [44, 82]],
  "5-3-2": [[4, 50], [22, 8], [18, 30], [17, 50], [18, 70], [22, 92], [32, 30], [31, 50], [32, 70], [45, 38], [45, 62]],
  "4-1-4-1": [[4, 50], [20, 15], [18, 38], [18, 62], [20, 85], [27, 50], [36, 15], [35, 38], [35, 62], [36, 85], [47, 50]],
};

export const numbers = [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11];

const pt = z.object({ x: z.number().min(-5).max(105), y: z.number().min(-5).max(105) });
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const id = z.string().min(1).max(40);

const arrowSchema = z.object({ id, a: pt, b: pt, color: hex, style: z.enum(["pass", "run", "dribble"]) });
const stepSchema = z.object({
  id, note: z.string().max(300),
  positions: z.record(id, pt),
  ball: pt.nullable(),
  arrows: z.array(arrowSchema).max(40),
});
const playerSchema = z.object({ id, side: z.enum(["home", "away"]), number: z.string().max(3), label: z.string().max(24) });

export const boardSchema = z.object({
  version: z.literal(1),
  title: z.string().max(120),
  teams: z.object({ home: z.object({ name: z.string().max(60), color: hex }), away: z.object({ name: z.string().max(60), color: hex }) }),
  players: z.array(playerSchema).max(30),
  steps: z.array(stepSchema).min(1).max(40),
}).refine((b) => new Set(b.players.map((p) => p.id)).size === b.players.length, "Player IDs must be unique")
  .refine((b) => b.steps.every((s) => b.players.every((p) => s.positions[p.id])), "Every step needs a position for every player");

export function lineup(side, formation) {
  const shape = formations[formation] ?? formations["4-3-3"];
  return shape.map(([x, y]) => (side === "home" ? { x, y } : { x: 100 - x, y: 100 - y }));
}

export function newBoard(homeFormation = "4-3-3", awayFormation = "4-4-2") {
  const players = [];
  /** @type {Record<string, {x: number, y: number}>} */
  const positions = {};
  for (const [side, f] of [["home", homeFormation], ["away", awayFormation]]) {
    lineup(side, f).forEach((p, i) => {
      const pid = `${side[0]}${i + 1}`;
      players.push({ id: pid, side, number: String(numbers[i]), label: "" });
      positions[pid] = p;
    });
  }
  return {
    version: 1, title: "",
    teams: { home: { name: "Home", color: "#2f7fd8" }, away: { name: "Away", color: "#e2524b" } },
    players,
    steps: [{ id: "s1", note: "", positions, ball: { x: 50, y: 50 }, arrows: [] }],
  };
}

/** Apply a formation to one side of a step, keeping player identities in order. */
export function applyFormation(board, stepIndex, side, formation) {
  const spots = lineup(side, formation);
  const ids = board.players.filter((p) => p.side === side).map((p) => p.id);
  const step = board.steps[stepIndex];
  const positions = { ...step.positions };
  ids.forEach((pid, i) => { if (spots[i]) positions[pid] = spots[i]; });
  return { ...board, steps: board.steps.map((s, i) => (i === stepIndex ? { ...s, positions } : s)) };
}

const ease = (t) => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Positions and ball between two steps, eased. t in [0, 1]. */
export function interpolate(from, to, t) {
  const k = ease(Math.min(1, Math.max(0, t)));
  /** @type {Record<string, {x: number, y: number}>} */
  const positions = {};
  for (const key of Object.keys(to.positions)) positions[key] = from.positions[key] ? mix(from.positions[key], to.positions[key], k) : to.positions[key];
  const ball = from.ball && to.ball ? mix(from.ball, to.ball, k) : to.ball;
  return { positions, ball };
}

/** Distance in metres a player covers between two steps on a pitch of the given size. */
export function runDistance(from, to, playerId, length = 105, width = 68) {
  const a = from.positions[playerId], b = to.positions[playerId];
  if (!a || !b) return 0;
  return Math.hypot(((b.x - a.x) / 100) * length, ((b.y - a.y) / 100) * width);
}
