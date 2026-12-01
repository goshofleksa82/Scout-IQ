"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { z } from "zod";
import { applyFormation, boardSchema, formations, interpolate, newBoard, runDistance } from "../../lib/tactics.mjs";
import { PitchLines, mx, my } from "../../components/video/pitch";
import "../archive/archive.css";
import "./board.css";

type Board = z.infer<typeof boardSchema>;
type Step = Board["steps"][number];
type P = { x: number; y: number };
type Tool = "move" | "pass" | "run" | "dribble" | "erase";
const AUTOSAVE = "scoutiq.board.autosave.v1";
const SEGMENT = 1400;
const arrowColor = { pass: "#ffffff", run: "#ffd67c", dribble: "#9be8b4" } as const;

function saveFile(content: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function wavy(a: P, b: P) {
  const ax = mx(a.x), ay = my(a.y), bx = mx(b.x), by = my(b.y);
  const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.floor(len / 2.2));
  const ux = (bx - ax) / len, uy = (by - ay) / len;
  let d = `M${ax} ${ay}`;
  for (let i = 1; i <= n; i++) {
    const t = i / n, side = i % 2 ? .9 : -.9, end = i === n;
    d += ` L${ax + (bx - ax) * t + (end ? 0 : -uy * side)} ${ay + (by - ay) * t + (end ? 0 : ux * side)}`;
  }
  return d;
}

export default function BoardPage() {
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<Board>(() => boardSchema.parse(newBoard()));
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("move");
  const [selected, setSelected] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ a: P; b: P } | null>(null);
  const [anim, setAnim] = useState<{ positions: Record<string, P>; ball: P | null; arrows: Step["arrows"]; fade: number } | null>(null);
  const [trails, setTrails] = useState(true);
  const [names, setNames] = useState(true);
  const [error, setError] = useState("");
  const history = useRef<Board[]>([]);
  const raf = useRef(0);

  const step = board.steps[Math.min(index, board.steps.length - 1)];
  const prev = index > 0 ? board.steps[index - 1] : null;
  const positions = anim?.positions ?? step.positions;
  const ball = anim ? anim.ball : step.ball;

  useEffect(() => {
    try { const raw = localStorage.getItem(AUTOSAVE); if (raw) setBoard(boardSchema.parse(JSON.parse(raw))); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => { try { localStorage.setItem(AUTOSAVE, JSON.stringify(board)); } catch { /* full */ } }, 600);
    return () => window.clearTimeout(id);
  }, [board]);

  function commit(next: Board) {
    history.current = [...history.current.slice(-49), board];
    setBoard(next);
  }
  function undo() {
    const last = history.current.pop();
    if (last) { setBoard(last); setIndex((i) => Math.min(i, last.steps.length - 1)); }
  }
  const setStep = (fields: Partial<Step>, record = true) => {
    const next = { ...board, steps: board.steps.map((s, i) => (i === index ? { ...s, ...fields } : s)) };
    if (record) commit(next); else setBoard(next);
  };

  function toPitch(e: PointerEvent<SVGElement>): P {
    const el = svg.current!, ctm = el.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const c = (v: number) => Math.round(Math.min(103, Math.max(-3, v)) * 10) / 10;
    return { x: c((p.x / 105) * 100), y: c((p.y / 68) * 100) };
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    if (anim) return;
    const target = (e.target as Element).closest("[data-token]")?.getAttribute("data-token");
    if (tool === "move" && target) {
      history.current = [...history.current.slice(-49), board];
      setDrag(target);
      if (target !== "ball") setSelected(target);
      svg.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "erase") {
      const arrow = (e.target as Element).closest("[data-arrow]")?.getAttribute("data-arrow");
      if (arrow) setStep({ arrows: step.arrows.filter((a) => a.id !== arrow) });
      return;
    }
    if (tool !== "move") {
      const p = target === "ball" && step.ball ? step.ball : target && step.positions[target] ? step.positions[target] : toPitch(e);
      setDraft({ a: p, b: p });
      svg.current?.setPointerCapture(e.pointerId);
    } else setSelected("");
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (drag) {
      const p = toPitch(e);
      if (drag === "ball") setStep({ ball: p }, false);
      else setStep({ positions: { ...step.positions, [drag]: p } }, false);
    } else if (draft) setDraft({ ...draft, b: toPitch(e) });
  }
  function up() {
    if (draft && tool !== "move" && tool !== "erase" && Math.hypot(draft.b.x - draft.a.x, draft.b.y - draft.a.y) > 1.5 && step.arrows.length < 40) {
      setStep({ arrows: [...step.arrows, { id: crypto.randomUUID().slice(0, 12), a: draft.a, b: draft.b, color: arrowColor[tool], style: tool }] });
    }
    setDrag(null); setDraft(null);
  }

  function addStep() {
    if (board.steps.length >= 40) return;
    const copy: Step = { ...step, id: crypto.randomUUID().slice(0, 12), note: "", arrows: [], positions: { ...step.positions } };
    commit({ ...board, steps: [...board.steps.slice(0, index + 1), copy, ...board.steps.slice(index + 1)] });
    setIndex(index + 1);
  }
  function deleteStep() {
    if (board.steps.length <= 1) return;
    commit({ ...board, steps: board.steps.filter((_, i) => i !== index) });
    setIndex(Math.max(0, index - 1));
  }

  function play(from = 0) {
    cancelAnimationFrame(raf.current);
    if (board.steps.length < 2) return;
    setSelected(""); setTool("move");
    const start = performance.now();
    const total = (board.steps.length - 1) * SEGMENT;
    const frame = (now: number) => {
      const elapsed = Math.min(total, now - start + from * SEGMENT);
      const seg = Math.min(board.steps.length - 2, Math.floor(elapsed / SEGMENT));
      const t = (elapsed - seg * SEGMENT) / SEGMENT;
      const a = board.steps[seg], b = board.steps[seg + 1];
      // hold briefly on each step so its arrows can be read, then move
      const moveT = Math.max(0, (t - .35) / .65);
      const { positions: pos, ball: bl } = interpolate(a, b, moveT);
      setAnim({ positions: pos, ball: bl, arrows: a.arrows, fade: 1 - moveT });
      setIndex(seg);
      if (elapsed >= total) { setAnim(null); setIndex(board.steps.length - 1); return; }
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  }
  const stop = () => { cancelAnimationFrame(raf.current); setAnim(null); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if ((e.key === "z" && (e.ctrlKey || e.metaKey)) || e.key === "z") { e.preventDefault(); undo(); }
      else if (e.key === "ArrowRight") setIndex((i) => Math.min(board.steps.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      else if (e.key === " ") { e.preventDefault(); if (anim) stop(); else play(); }
      else if (e.key === "Escape") { stop(); setDraft(null); setSelected(""); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  async function exportPng() {
    const el = svg.current;
    if (!el) return;
    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const vb = el.viewBox.baseVal, scale = 1920 / vb.width;
    clone.setAttribute("width", String(vb.width * scale)); clone.setAttribute("height", String(vb.height * scale));
    const img = new Image();
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
    try {
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); img.src = url; });
      const c = document.createElement("canvas");
      c.width = vb.width * scale; c.height = vb.height * scale;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#0e1824"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (blob) saveFile(blob, `${(board.title || "tactical-board").replace(/[^\w-]+/g, "-")}-step-${index + 1}.png`, "image/png");
    } catch { setError("The image could not be created in this browser."); }
    finally { URL.revokeObjectURL(url); }
  }

  async function open(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error();
      const parsed = boardSchema.parse(JSON.parse(await file.text()));
      commit(parsed); setIndex(0); setError("");
    } catch { setError("Choose a valid ScoutIQ board JSON under 2 MB."); }
  }

  const sel = board.players.find((p) => p.id === selected);
  const arrows = anim ? anim.arrows : step.arrows;

  return (
    <div className="archive-page board-page">
      <header>
        <h1>Tactical board</h1>
        <p>Set up both teams, drag players, draw passes and runs, then build steps and play them as an animation. Everything stays in this browser until you export it.</p>
      </header>
      {!!error && <p role="alert" className="v-error">{error} <button onClick={() => setError("")}>×</button></p>}

      <section className="archive-card">
        <div className="archive-fields">
          <label>Board name<input maxLength={120} value={board.title} onChange={(e) => setBoard({ ...board, title: e.target.value })} /></label>
          {(["home", "away"] as const).map((s) => <label key={s}>{s === "home" ? "Home team" : "Away team"}
            <span className="b-team">
              <input maxLength={60} value={board.teams[s].name} onChange={(e) => setBoard({ ...board, teams: { ...board.teams, [s]: { ...board.teams[s], name: e.target.value } } })} />
              <input type="color" aria-label={`${s} colour`} value={board.teams[s].color} onChange={(e) => setBoard({ ...board, teams: { ...board.teams, [s]: { ...board.teams[s], color: e.target.value } } })} />
              <select aria-label={`${s} formation`} defaultValue="" onChange={(e) => { if (e.target.value) commit(boardSchema.parse(applyFormation(board, index, s, e.target.value))); e.target.value = ""; }}>
                <option value="">Formation…</option>{Object.keys(formations).map((f) => <option key={f}>{f}</option>)}
              </select>
            </span>
          </label>)}
        </div>
      </section>

      <section className="archive-card b-studio">
        <div className="archive-actions" role="toolbar" aria-label="Board tools">
          {([["move", "✥ Move"], ["pass", "→ Pass"], ["run", "⇢ Run"], ["dribble", "〰 Dribble"], ["erase", "⌫ Erase arrow"]] as [Tool, string][]).map(([t, l]) =>
            <button key={t} aria-pressed={tool === t} onClick={() => setTool(t)}>{l}</button>)}
          <button onClick={undo} disabled={!history.current.length}>Undo (Z)</button>
          <label className="v-check"><input type="checkbox" checked={trails} onChange={(e) => setTrails(e.target.checked)} /> Movement trails</label>
          <label className="v-check"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> Names</label>
        </div>

        <div ref={wrap} className="b-stage">
          <svg ref={svg} viewBox="-4 -4 113 76" fontFamily="system-ui, sans-serif" className={`b-pitch tool-${tool}`} role="application" aria-label="Tactical board"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <PitchLines />
            {trails && prev && !anim && board.players.map((p) => {
              const a = prev.positions[p.id], b = step.positions[p.id];
              if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 1) return null;
              const d = runDistance(prev, step, p.id);
              return <g key={p.id} className="b-trail">
                <circle cx={mx(a.x)} cy={my(a.y)} r="1.5" fill={board.teams[p.side].color} opacity=".3" />
                <line x1={mx(a.x)} y1={my(a.y)} x2={mx(b.x)} y2={my(b.y)} stroke={board.teams[p.side].color} strokeWidth=".3" strokeDasharray="1 .8" opacity=".7" />
                <text x={(mx(a.x) + mx(b.x)) / 2} y={(my(a.y) + my(b.y)) / 2 - .8} fontSize="1.6" textAnchor="middle" fill="#fff" opacity=".8">{d.toFixed(0)} m</text>
              </g>;
            })}
            <g opacity={anim ? anim.fade : 1}>
              {arrows.map((a) => {
                const common = { stroke: a.color, strokeWidth: .45, fill: "none", "data-arrow": a.id, className: "b-arrow" };
                const ang = Math.atan2(my(a.b.y) - my(a.a.y), mx(a.b.x) - mx(a.a.x)), hx = mx(a.b.x), hy = my(a.b.y);
                return <g key={a.id}>
                  {a.style === "dribble" ? <path d={wavy(a.a, a.b)} {...common} /> :
                    <line x1={mx(a.a.x)} y1={my(a.a.y)} x2={hx} y2={hy} {...common} strokeDasharray={a.style === "run" ? "1.4 1" : undefined} />}
                  <polygon points={`${hx},${hy} ${hx - Math.cos(ang - .45) * 2},${hy - Math.sin(ang - .45) * 2} ${hx - Math.cos(ang + .45) * 2},${hy - Math.sin(ang + .45) * 2}`} fill={a.color} data-arrow={a.id} />
                </g>;
              })}
            </g>
            {draft && <line x1={mx(draft.a.x)} y1={my(draft.a.y)} x2={mx(draft.b.x)} y2={my(draft.b.y)} stroke={tool in arrowColor ? arrowColor[tool as keyof typeof arrowColor] : "#fff"} strokeWidth=".45" strokeDasharray="1 .6" />}
            {board.players.map((p) => {
              const at = positions[p.id];
              if (!at) return null;
              const color = board.teams[p.side].color;
              return <g key={p.id} data-token={p.id} className="b-token" transform={`translate(${mx(at.x)} ${my(at.y)})`}>
                <circle r="2.1" fill={color} stroke={selected === p.id ? "#ffd67c" : "#0e1824"} strokeWidth={selected === p.id ? .6 : .35} />
                <text y=".75" fontSize="2" textAnchor="middle" fill="#fff" fontWeight="700">{p.number}</text>
                {names && p.label && <text y="4.3" fontSize="1.6" textAnchor="middle" fill="#fff" stroke="#0e1824" strokeWidth=".35" paintOrder="stroke">{p.label}</text>}
              </g>;
            })}
            {ball && <g data-token="ball" className="b-token" transform={`translate(${mx(ball.x)} ${my(ball.y)})`}>
              <circle r="1.05" fill="#fff" stroke="#0e1824" strokeWidth=".3" /><circle r=".35" fill="#0e1824" />
            </g>}
          </svg>
        </div>

        <div className="b-steps">
          <div className="archive-actions">
            <button onClick={() => (anim ? stop() : play())} disabled={board.steps.length < 2}>{anim ? "■ Stop" : "▶ Play animation"}</button>
            <button onClick={() => { void wrap.current?.requestFullscreen().then(() => play()).catch(() => play()); }} disabled={board.steps.length < 2}>Present fullscreen</button>
            <span role="tablist" aria-label="Steps" className="b-step-tabs">
              {board.steps.map((s, i) => <button key={s.id} role="tab" aria-selected={i === index} aria-pressed={i === index} onClick={() => { stop(); setIndex(i); }}>{i + 1}</button>)}
            </span>
            <button onClick={addStep} disabled={board.steps.length >= 40}>+ Step</button>
            <button onClick={deleteStep} disabled={board.steps.length <= 1}>Delete step</button>
            <button onClick={() => setStep({ ball: step.ball ? null : { x: 50, y: 50 } })}>{step.ball ? "Hide ball" : "Show ball"}</button>
          </div>
          <label>Step {index + 1} note<textarea maxLength={300} value={step.note} onChange={(e) => setStep({ note: e.target.value }, false)} placeholder="e.g. 6 drops between centre-backs; full-backs push high" /></label>
        </div>

        {sel && <div className="archive-fields b-player">
          <label>Number<input maxLength={3} value={sel.number} onChange={(e) => setBoard({ ...board, players: board.players.map((p) => (p.id === sel.id ? { ...p, number: e.target.value } : p)) })} /></label>
          <label>Name<input maxLength={24} value={sel.label} onChange={(e) => setBoard({ ...board, players: board.players.map((p) => (p.id === sel.id ? { ...p, label: e.target.value } : p)) })} /></label>
        </div>}

        <div className="archive-actions">
          <button onClick={() => void exportPng()}>Export PNG</button>
          <button onClick={() => saveFile(JSON.stringify(boardSchema.parse(board), null, 2), `${(board.title || "tactical-board").replace(/[^\w-]+/g, "-")}.json`, "application/json")}>Save board</button>
          <label>Open board<input type="file" accept=".json,application/json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <button onClick={() => { if (window.confirm("Reset the board to two starting line-ups?")) { commit(boardSchema.parse(newBoard())); setIndex(0); } }}>Reset</button>
        </div>
        <p className="b-hint">Move tool: drag players or the ball. Arrow tools: drag from a player or anywhere on the pitch. Each step keeps its own positions and arrows; the animation holds on a step, then moves everyone to the next. ← → change step, Space plays.</p>
      </section>
    </div>
  );
}
