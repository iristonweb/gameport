import fs from "node:fs";
import path from "node:path";
const R = process.cwd();
const P = p => path.join(R, p);
const exists = p => fs.existsSync(P(p));
const rd = p => fs.readFileSync(P(p), "utf8");
const wr = (p, s) => {
  fs.mkdirSync(path.dirname(P(p)), { recursive: true });
  fs.writeFileSync(P(p), s, "utf8");
};
const nobom = s => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
const out = [];
const warn = [];
function injectImport(src, line) {
  if (src.includes(line)) return src;
  const lines = src.split(/\r?\n/);
  let at = 0;
  if (/^['"]use /.test(lines[0] ?? "")) at = 1;
  let last = -1;
  for (let i = at; i < lines.length; i++) {
    if (/^import\s/.test(lines[i])) last = i;
  }
  if (last >= 0) lines.splice(last + 1, 0, line);
  else lines.splice(at, 0, line);
  return lines.join("\n");
}
const CSS = `
/* GAMEPORT_IMMERSIVE_LAYER_START */
body {
  isolation: isolate;
}
.gp-immersive-layer {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
}
.gp-immersive-layer > * {
  position: absolute;
  pointer-events: none;
}
.gp-ambient {
  width: 46rem;
  height: 46rem;
  border-radius: 9999px;
  filter: blur(86px);
  opacity: 0.16;
  will-change: transform, opacity;
  animation: gp-drift 22s ease-in-out infinite;
}
.gp-ambient-a {
  top: -12rem;
  left: -10rem;
  background: radial-gradient(circle, rgba(255, 106, 0, 0.34), transparent 66%);
}
.gp-ambient-b {
  top: 18%;
  right: -14rem;
  background: radial-gradient(circle, rgba(255, 176, 32, 0.17), transparent 68%);
  animation-delay: -7s;
}
.gp-ambient-c {
  bottom: -16rem;
  left: 28%;
  background: radial-gradient(circle, rgba(255, 106, 0, 0.12), transparent 70%);
  animation-delay: -14s;
}
.gp-grid {
  inset: -20%;
  background-image:
    linear-gradient(to right, rgba(245, 246, 247, 0.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(245, 246, 247, 0.045) 1px, transparent 1px);
  background-size: 72px 72px;
  opacity: 0.22;
  mask-image: radial-gradient(circle at 50% 10%, black 0%, transparent 72%);
}
.gp-grain {
  inset: 0;
  opacity: 0.055;
  mix-blend-mode: soft-light;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.35'/%3E%3C/svg%3E");
  animation: gp-grain 8s steps(6) infinite;
}
.gp-cursor-spot {
  width: 640px;
  height: 640px;
  border-radius: 9999px;
  background: radial-gradient(circle, rgba(255, 106, 0, 0.10), rgba(255, 176, 32, 0.035) 35%, transparent 68%);
  mix-blend-mode: screen;
  opacity: 0;
  transform: translate3d(-9999px, -9999px, 0);
  will-change: transform;
}
body.gp-pointer-fine .gp-cursor-spot {
  opacity: 0.9;
}
.gp-vignette {
  inset: 0;
  background: radial-gradient(circle at 50% 35%, transparent 38%, rgba(10, 10, 11, 0.18) 72%, rgba(10, 10, 11, 0.42) 100%);
}
.gp-reveal {
  opacity: 0;
  transform: translate3d(0, 20px, 0);
  transition:
    opacity 0.75s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
}
.gp-reveal.is-visible {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}
.gp-tilt {
  position: relative;
  transform: perspective(1000px) rotateX(var(--gp-rx, 0deg)) rotateY(var(--gp-ry, 0deg)) translate3d(0, 0, 0);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
  transform-style: preserve-3d;
}
.gp-tilt:hover {
  box-shadow: 0 28px 70px -34px rgba(255, 106, 0, 0.42);
}
.gp-glow-ring {
  isolation: isolate;
}
.gp-glow-ring::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(135deg, rgba(255, 106, 0, 0.65), rgba(255, 176, 32, 0.22), transparent 58%, rgba(255, 106, 0, 0.18));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  transition: opacity 0.25s ease;
  pointer-events: none;
}
.gp-glow-ring:hover::after {
  opacity: 1;
}
.gp-depth {
  box-shadow:
    inset 0 1px 0 rgba(245, 246, 247, 0.055),
    0 18px 50px -32px rgba(0, 0, 0, 0.85);
}
.gp-live-dot-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.gp-live-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: #FF6A00;
  box-shadow: 0 0 0 0 rgba(255, 106, 0, 0.55);
  animation: gp-pulse 2.2s ease-out infinite;
}
.gp-shimmer {
  position: relative;
  overflow: hidden;
}
.gp-shimmer::before {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(245, 246, 247, 0.07), transparent);
  transform: translateX(-100%);
  animation: gp-shimmer 1.8s ease-in-out infinite;
}
.gp-focus-ring:focus-visible {
  outline: 2px solid rgba(255, 106, 0, 0.75);
  outline-offset: 2px;
}
.gp-section-title {
  margin-bottom: 1.5rem;
}
.gp-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 12px;
  line-height: 1;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #FFB020;
  margin-bottom: 0.65rem;
}
.gp-section-title h2 {
  font-size: clamp(1.75rem, 3vw, 2.75rem);
  line-height: 1.05;
  letter-spacing: -0.03em;
  color: #F5F6F7;
}
.gp-section-title p {
  margin-top: 0.75rem;
  max-width: 48rem;
  color: #9AA3AF;
}
@keyframes gp-drift {
  0%, 100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  33% {
    transform: translate3d(2rem, -1.5rem, 0) scale(1.05);
  }
  66% {
    transform: translate3d(-1.5rem, 1rem, 0) scale(0.97);
  }
}
@keyframes gp-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(255, 106, 0, 0.55);
  }
  70% {
    box-shadow: 0 0 0 12px rgba(255, 106, 0, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(255, 106, 0, 0);
  }
}
@keyframes gp-shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(100%);
  }
}
@keyframes gp-grain {
  0% {
    transform: translate3d(0, 0, 0);
  }
  25% {
    transform: translate3d(-3%, 2%, 0);
  }
  50% {
    transform: translate3d(2%, -3%, 0);
  }
  75% {
    transform: translate3d(-2%, -2%, 0);
  }
  100% {
    transform: translate3d(0, 0, 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gp-ambient,
  .gp-grain,
  .gp-live-dot,
  .gp-shimmer::before {
    animation: none !important;
  }
  .gp-cursor-spot {
    display: none !important;
  }
  .gp-reveal {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
  .gp-tilt {
    transform: none !important;
  }
}
/* GAMEPORT_IMMERSIVE_LAYER_END */
`;
const LAYER = `
"use client";
import { useEffect, useRef } from "react";
export function ImmersiveLayer() {
  const spotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.body.classList.add("gp-immersive-mounted");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (fine) {
      document.body.classList.add("gp-pointer-fine");
    }
    if (reduce || !fine) {
      return () => {
        document.body.classList.remove("gp-immersive-mounted");
        document.body.classList.remove("gp-pointer-fine");
      };
    }
    const el = spotRef.current;
    if (!el) return;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
    };
    const loop = () => {
      tx += (x - tx) * 0.12;
      ty += (y - ty) * 0.12;
      el.style.transform = "translate3d(" + (tx - 320) + "px, " + (ty - 320) + "px, 0)";
      frame = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      document.body.classList.remove("gp-immersive-mounted");
      document.body.classList.remove("gp-pointer-fine");
    };
  }, []);
  return (
    <div aria-hidden="true" className="gp-immersive-layer">
      <div className="gp-ambient gp-ambient-a" />
      <div className="gp-ambient gp-ambient-b" />
      <div className="gp-ambient gp-ambient-c" />
      <div className="gp-grid" />
      <div className="gp-grain" />
      <div ref={spotRef} className="gp-cursor-spot" />
      <div className="gp-vignette" />
    </div>
  );
}
`;
const UI = `
"use client";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setVisible(true);
            io.disconnect();
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={"gp-reveal " + (visible ? "is-visible " : "") + className}
      style={{ transitionDelay: delay + "ms" }}
    >
      {children}
    </div>
  );
}
export function TiltCard({
  children,
  className = "",
  intensity = 1,
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const handleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--gp-ry", ((px - 0.5) * 10 * intensity).toFixed(2) + "deg");
    el.style.setProperty("--gp-rx", ((0.5 - py) * 8 * intensity).toFixed(2) + "deg");
  };
  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--gp-rx", "0deg");
    el.style.setProperty("--gp-ry", "0deg");
  };
  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      className={"gp-tilt gp-glow-ring gp-depth " + className}
    >
      {children}
    </div>
  );
}
export function LiveDot({ label }: { label?: string }) {
  return (
    <span className="gp-live-dot-wrap">
      <span className="gp-live-dot" />
      {label ? <span>{label}</span> : null}
    </span>
  );
}
export function AnimatedNumber({
  value,
  duration = 900,
  className = "",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const displayRef = useRef(0);
  const [display, setDisplay] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setVisible(true);
            io.disconnect();
          }
        });
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      displayRef.current = value;
      setDisplay(value);
      return;
    }
    const from = displayRef.current;
    const to = value;
    if (from === to) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (to - from) * eased;
      displayRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, visible, duration]);
  const formatted = new Intl.NumberFormat("ru-RU").format(Math.round(display));
  return (
    <span ref={ref} className={className}>
      {formatted}
    </span>
  );
}
export function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="gp-section-title">
      <Reveal>
        {eyebrow ? <div className="gp-eyebrow">{eyebrow}</div> : null}
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </Reveal>
    </div>
  );
}
`;
const cssFile = "app/globals.css";
if (!exists(cssFile)) {
  warn.push("missing " + cssFile);
} else {
  const before = nobom(rd(cssFile));
  if (before.includes("GAMEPORT_IMMERSIVE_LAYER_START")) {
    out.push("globals.css already has immersive layer");
  } else {
    wr(cssFile, before.trimEnd() + "\n" + CSS + "\n");
    out.push("globals.css immersive CSS appended");
  }
}
const layerFile = "src/components/layout/ImmersiveLayer.tsx";
wr(layerFile, LAYER.trimStart());
out.push("created " + layerFile);
const uiFile = "src/components/ui/Immersive.tsx";
wr(uiFile, UI.trimStart());
out.push("created " + uiFile);
const layoutFile = "app/layout.tsx";
if (!exists(layoutFile)) {
  warn.push("missing " + layoutFile);
} else {
  let s = nobom(rd(layoutFile));
  if (s.includes("ImmersiveLayer")) {
    out.push("layout already patched");
  } else {
    s = injectImport(s, "import { ImmersiveLayer } from \"@/components/layout/ImmersiveLayer\";");
    if (s.includes("{children}")) {
      s = s.replace("{children}", "<ImmersiveLayer />\n      {children}");
      wr(layoutFile, s);
      out.push("layout patched with ImmersiveLayer");
    } else {
      wr(layoutFile, s);
      warn.push("layout import added, but {children} anchor not found");
    }
  }
}
console.log("=== I13A IMMERSIVE LAYER ===");
console.log("applied=" + out.length);
console.log("warnings=" + warn.length);
out.forEach(x => console.log("  OK  " + x));
if (warn.length) warn.forEach(x => console.log("  !!  " + x));