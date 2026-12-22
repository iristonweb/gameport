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
