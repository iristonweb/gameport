"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

type Cleanup = () => void;

export function ImmersiveLayer() {
  const spotRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(pointer: fine)");

    document.body.classList.add("gp-immersive-mounted");
    document.body.setAttribute("data-gp-route", pathname || "/");

    if (fine.matches) {
      document.body.classList.add("gp-pointer-fine");
    } else {
      document.body.classList.remove("gp-pointer-fine");
    }

    const cleanups: Cleanup[] = [];

    if (!reduce.matches && fine.matches) {
      const el = spotRef.current;

      if (el) {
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

        cleanups.push(() => {
          window.removeEventListener("pointermove", onMove);
          cancelAnimationFrame(frame);
        });
      }
    }

    const progressEl = progressRef.current;

    if (progressEl) {
      let frame = 0;

      const update = () => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        progressEl.style.transform = "scaleX(" + p + ")";
        frame = 0;
      };

      const onScroll = () => {
        if (!frame) {
          frame = requestAnimationFrame(update);
        }
      };

      update();

      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll, { passive: true });

      cleanups.push(() => {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
        if (frame) cancelAnimationFrame(frame);
      });
    }

    const header = document.querySelector("header");
    if (header) {
      const onScrollHeader = () => {
        header.classList.toggle("gp-header-scrolled", window.scrollY > 8);
      };
      onScrollHeader();
      window.addEventListener("scroll", onScrollHeader, { passive: true });
      cleanups.push(() => {
        window.removeEventListener("scroll", onScrollHeader);
        header.classList.remove("gp-header-scrolled");
      });
    }
    const stripSlash = (v: string) => (v.endsWith("/") && v !== "/" ? v.slice(0, -1) : v);
    const navLinks = Array.from(
      document.querySelectorAll<HTMLAnchorElement>('header a[href^="/"], nav a[href^="/"]')
    );
    const current = stripSlash(pathname || "/") || "/";
    navLinks.forEach(a => {
      a.classList.remove("gp-nav-active");
      const href = stripSlash(a.getAttribute("href") || "") || "/";
      if (href === current || (href !== "/" && current.startsWith(href))) {
        a.classList.add("gp-nav-active");
      }
    });
    if (!reduce.matches) {
      const revealSelector = [
        "main h1",
        "main h2",
        "main h3",
        "main h4",
        "main section > *",
        'main [class*="grid"] > *',
        "main article",
        "main form > *",
        "main [data-gp-reveal]"
      ].join(", ");

      const revealTargets = Array.from(document.querySelectorAll<HTMLElement>(revealSelector)).slice(0, 350);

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

        const seen = new WeakMap<Element, number>();

        revealTargets.forEach(node => {
          const parent = node.parentElement || document.body;
          const idx = seen.get(parent) ?? 0;
          seen.set(parent, idx + 1);

          node.classList.add("gp-reveal");
          node.style.transitionDelay = Math.min(idx * 45, 360) + "ms";
          io.observe(node);
        });

        cleanups.push(() => io.disconnect());
      } else {
        revealTargets.forEach(node => node.classList.add("is-visible"));
      }

      const rowTargets = Array.from(document.querySelectorAll<HTMLElement>("main table tbody tr")).slice(0, 300);

      if (rowTargets.length && typeof IntersectionObserver !== "undefined") {
        const io = new IntersectionObserver(
          entries => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                io.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.03, rootMargin: "0px 0px -2% 0px" }
        );

        const seen = new WeakMap<Element, number>();

        rowTargets.forEach(row => {
          const table = row.closest("table") || document.body;
          const idx = seen.get(table) ?? 0;
          seen.set(table, idx + 1);

          row.classList.add("gp-fade-in");
          row.style.transitionDelay = Math.min(idx * 22, 260) + "ms";
          io.observe(row);
        });

        cleanups.push(() => io.disconnect());
      } else {
        rowTargets.forEach(row => row.classList.add("is-visible"));
      }

      const tiltSelector = [
        'main [class*="rounded-2xl"]',
        'main [class*="rounded-xl"]',
        "main article",
        "[data-gp-tilt]"
      ].join(", ");

      const tiltTargets = Array.from(document.querySelectorAll<HTMLElement>(tiltSelector)).slice(0, 160);

      tiltTargets.forEach(card => {
        if (card.closest("table")) return;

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
    }

    return () => {
      cleanups.forEach(fn => fn());
      document.body.classList.remove("gp-immersive-mounted");
      document.body.classList.remove("gp-pointer-fine");
      document.body.removeAttribute("data-gp-route");
    };
  }, [pathname]);

  return (
    <>
      <div aria-hidden="true" className="gp-scroll-progress">
        <div ref={progressRef} className="gp-scroll-progress-bar" />
      </div>

      <div aria-hidden="true" className="gp-immersive-layer">
        <div className="gp-ambient gp-ambient-a" />
        <div className="gp-ambient gp-ambient-b" />
        <div className="gp-ambient gp-ambient-c" />
        <div className="gp-grid" />
        <div className="gp-grain" />
        <div ref={spotRef} className="gp-cursor-spot" />
        <div className="gp-vignette" />
      </div>
    </>
  );
}
