"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
export function ImmersiveLayer() {
  const spotRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    document.body.classList.add("gp-immersive-mounted");
    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (fine.matches) {
      document.body.classList.add("gp-pointer-fine");
    }
    if (reduce.matches || !fine.matches) {
      return () => {
        document.body.classList.remove("gp-immersive-mounted");
        document.body.classList.remove("gp-pointer-fine");
      };
    }
    const el = spotRef.current;
    if (!el) {
      return () => {
        document.body.classList.remove("gp-immersive-mounted");
        document.body.classList.remove("gp-pointer-fine");
      };
    }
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
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cleanups: Array<() => void> = [];
    const revealSelector = 'main article, main [data-gp-reveal], main [class*="rounded-2xl"], main [class*="rounded-xl"]';
    const revealTargets = Array.from(document.querySelectorAll<HTMLElement>(revealSelector)).slice(0, 250);
    if (revealTargets.length && typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
      );
      revealTargets.forEach(node => {
        if (!node.classList.contains("gp-reveal")) {
          node.classList.add("gp-reveal");
        }
        io.observe(node);
      });
      cleanups.push(() => io.disconnect());
    }
    const tiltSelector = 'main [class*="rounded-2xl"], main [class*="rounded-xl"], [data-gp-tilt]';
    const tiltTargets = Array.from(document.querySelectorAll<HTMLElement>(tiltSelector)).slice(0, 120);
    tiltTargets.forEach(card => {
      card.classList.add("gp-tilt", "gp-glow-ring", "gp-depth");
      const onMove = (event: PointerEvent) => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        card.style.setProperty("--gp-ry", ((px - 0.5) * 9).toFixed(2) + "deg");
        card.style.setProperty("--gp-rx", ((0.5 - py) * 7).toFixed(2) + "deg");
      };
      const onLeave = () => {
        card.style.setProperty("--gp-rx", "0deg");
        card.style.setProperty("--gp-ry", "0deg");
      };
      card.addEventListener("pointermove", onMove);
      card.addEventListener("pointerleave", onLeave);
      cleanups.push(() => {
        card.removeEventListener("pointermove", onMove);
        card.removeEventListener("pointerleave", onLeave);
      });
    });
    return () => {
      cleanups.forEach(fn => fn());
    };
  }, [pathname]);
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
