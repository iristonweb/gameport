"use client";
import { useEffect, useRef, useState } from "react";
type Props = { value: number; className?: string; duration?: number; intro?: boolean };
export default function LiveNumber({ value, className = "", duration = 700, intro = false }: Props) {
  const target = Number.isFinite(value) ? Math.round(value) : 0;
  const [n, setN] = useState(target);
  const prev = useRef<number | null>(null);
  const raf = useRef(0);
  useEffect(() => {
    const reduce = typeof window !== "undefined"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const first = prev.current === null;
    const from = first ? (intro ? Math.round(target * 0.9) : target) : (prev.current as number);
    prev.current = target;
    if (reduce || from === target) { setN(target); return; }
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(from + (target - from) * eased));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration, intro]);
  return <span className={"gp-num " + className}>{n.toLocaleString("ru-RU")}</span>;
}
