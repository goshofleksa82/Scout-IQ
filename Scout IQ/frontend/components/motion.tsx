"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
const MotionContext = createContext({
  enabled: true,
  systemReduced: false,
  toggle: () => {},
});
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = useState(true),
    [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setSystemReduced(query.matches);
      if (query.matches) setEnabled(false);
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <MotionContext.Provider
      value={{ enabled, systemReduced, toggle: () => setEnabled((v) => !v) }}
    >
      <div
        className="motion-root"
        data-motion={enabled && !systemReduced ? "on" : "off"}
      >
        {children}
      </div>
    </MotionContext.Provider>
  );
}
export function MotionControl() {
  const { enabled, systemReduced, toggle } = useContext(MotionContext);
  return (
    <button
      className="motion-control"
      onClick={toggle}
      disabled={systemReduced}
      aria-label={
        systemReduced
          ? "Animations paused by system preference"
          : enabled
            ? "Pause animations"
            : "Enable animations"
      }
      title={
        systemReduced
          ? "Reduced motion follows your system preference"
          : enabled
            ? "Pause animations"
            : "Enable animations"
      }
    >
      {enabled && !systemReduced ? <Pause size={14} /> : <Play size={14} />}
      <span>Motion {enabled && !systemReduced ? "on" : "off"}</span>
    </button>
  );
}
export function AnimatedNumber({
  value,
  digits = 0,
  suffix = "",
}: {
  value: number | null | undefined;
  digits?: number;
  suffix?: string;
}) {
  const { enabled, systemReduced } = useContext(MotionContext),
    [shown, setShown] = useState(value ?? 0);
  useEffect(() => {
    if (value == null || !enabled || systemReduced) {
      setShown(value ?? 0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const draw = (time: number) => {
      const t = Math.min((time - start) / 700, 1);
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [value, enabled, systemReduced]);
  const format = (n: number) =>
    new Intl.NumberFormat("en-GB", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n);
  return (
    <span className="animated-number">
      <span aria-hidden="true">
        {value == null ? "—" : format(shown) + suffix}
      </span>
      <span className="number-label">
        {value == null ? "Not recorded" : format(value) + suffix}
      </span>
    </span>
  );
}
export function PitchVisual() {
  const { enabled, systemReduced } = useContext(MotionContext);
  return (
    <div className="showcase-pitch" aria-hidden="true">
      <div className="pitch-grid" />
      <div className="pitch-outline">
        <span className="pitch-half" />
        <span className="pitch-centre" />
        <span className="pitch-area a" />
        <span className="pitch-area b" />
        {["a", "b", "c", "d", "e", "f", "g"].map((p, i) => (
          <span
            key={p}
            className={`tactical-node node-${p}`}
            style={{ "--i": i } as React.CSSProperties}
          >
            {String(i + 1).padStart(2, "0")}
          </span>
        ))}
        <svg className="pitch-paths" viewBox="0 0 400 240">
          <path d="M70 165 L145 90 L220 155 L310 60" />
          <circle r="4">
            {enabled && !systemReduced && (
              <animateMotion
                dur="6s"
                repeatCount="indefinite"
                path="M70 165 L145 90 L220 155 L310 60"
              />
            )}
          </circle>
        </svg>
      </div>
      <span className="pitch-orbit" />
      <span className="pitch-footnote">
        EVERY CONNECTION. A NEW PERSPECTIVE.
      </span>
    </div>
  );
}
