"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { getLenis, onIdle, setLenis } from "@/lib/motion";

/**
 * Site-wide motion engine (renders nothing):
 *  - Lenis inertial scrolling
 *  - scroll reveal (fade/slide up, stagger) for [data-reveal] and glass panels inside <main>
 *  - word-by-word highlight for [data-words]
 *  - home hero scroll scrub ([data-hero=text|media]) and header "scrolled" state
 *  - page transition of <main> on route change, pointer-following highlight on glass panels
 * Everything except the header state is skipped when the user prefers reduced motion.
 */

const REVEAL = "[data-reveal], .bg-surface.border";
const EASE = "cubic-bezier(.2,.8,.2,1)";
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function MotionProvider() {
  const pathname = usePathname();
  const firstRoute = useRef(true);
  const popNav = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    const main = document.getElementById("main");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const header = () => document.querySelector<HTMLElement>("[data-site-header]");

    let lenis: Lenis | null = null;
    let io: IntersectionObserver | null = null;
    let mo: MutationObserver | null = null;
    let scanQueued = false;

    // Decorative loops (title shimmer, player float, background drift) start on the first interaction,
    // so they never compete with the initial render.
    const liveEvents = ["pointermove", "pointerdown", "wheel", "touchstart", "keydown", "scroll"] as const;
    const stopListening = () => liveEvents.forEach((ev) => window.removeEventListener(ev, goLive));
    function goLive() {
      root.classList.add("motion-live");
      stopListening();
    }
    if (!reduced) liveEvents.forEach((ev) => window.addEventListener(ev, goLive, { passive: true }));

    // Frosted glass (backdrop blur) on first interaction or after a few seconds — not a motion
    // effect, so it also applies with reduced motion.
    const glassOn = () => {
      root.classList.add("glass-on");
      liveEvents.forEach((ev) => window.removeEventListener(ev, glassOn));
      window.clearTimeout(glassTimer);
    };
    liveEvents.forEach((ev) => window.addEventListener(ev, glassOn, { passive: true }));
    const glassTimer = window.setTimeout(glassOn, 6000);

    if (!reduced) {
      root.classList.add("motion-on");
    }
    const start = () => {
      if (reduced) return;
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 0.9,
        autoRaf: true,
        allowNestedScroll: true,
      });
      setLenis(lenis);

      io = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            const el = en.target as HTMLElement;
            io?.unobserve(el);
            el.classList.add("in");
            const done = (e: TransitionEvent) => {
              if (e.target !== el || e.propertyName !== "opacity") return;
              el.removeEventListener("transitionend", done);
              el.classList.remove("rv", "in");
              el.style.removeProperty("--d");
            };
            el.addEventListener("transitionend", done);
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
      );

      const scan = () => {
        scanQueued = false;
        if (!main || !io) return;
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        // 1) pick candidates (outermost only)
        const picked: HTMLElement[] = [];
        for (const el of main.querySelectorAll<HTMLElement>(REVEAL)) {
          if (el.dataset.rvd) continue;
          el.dataset.rvd = "1";
          if (el.closest("[data-hero], [role=dialog], [data-no-reveal]")) continue;
          if (el.parentElement?.closest("[data-rvd]")) continue;
          picked.push(el);
        }
        // 2) read all geometry first (no layout thrash) ...
        const below = picked.filter((el) => {
          const r = el.getBoundingClientRect();
          // already on screen, or off to the side in a horizontal scroller: leave visible
          return !((r.top < vh && r.bottom > 0) || r.left >= vw || r.right <= 0);
        });
        // 3) ... then write
        for (const el of below) {
          const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => below.includes(c as HTMLElement)) : [];
          el.style.setProperty("--d", `${Math.min(Math.max(sibs.indexOf(el), 0), 7) * 70}ms`);
          el.classList.add("rv");
          io.observe(el);
        }
      };
      const queueScan = () => {
        if (scanQueued) return;
        scanQueued = true;
        requestAnimationFrame(scan);
      };
      queueScan();
      if (main) {
        // only element additions matter (ignore text updates such as count-ups)
        mo = new MutationObserver((records) => {
          if (records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) queueScan();
        });
        mo.observe(main, { childList: true, subtree: true });
      }
    };
    const cancelStart = onIdle(start);

    // Scroll-linked frame: header state, hero scrub, word highlight
    const frame = () => {
      const y = window.scrollY;
      const vh = window.innerHeight;
      header()?.classList.toggle("is-scrolled", y > 10);
      if (reduced) return;
      const t = clamp01(y / (vh * 0.85));
      const txt = document.querySelector<HTMLElement>("[data-hero=text]");
      const med = document.querySelector<HTMLElement>("[data-hero=media]");
      if (txt && (t > 0 || txt.style.transform)) {
        txt.style.opacity = (1 - t * 1.15).toFixed(3);
        txt.style.transform = `translate3d(0,${(-t * 80).toFixed(1)}px,0)`;
        txt.style.filter = t > 0.002 ? `blur(${(t * 8).toFixed(2)}px)` : "";
      }
      if (med && (t > 0 || med.style.transform)) med.style.transform = `translate3d(0,${(t * 60).toFixed(1)}px,0) scale(${(1 + t * 0.12).toFixed(4)})`;
      for (const el of document.querySelectorAll<HTMLElement>("[data-words]")) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const p = clamp01((vh * 0.88 - r.top) / (vh * 0.5));
        const ws = el.querySelectorAll<HTMLElement>(".w");
        const n = ws.length;
        ws.forEach((w, i) => {
          w.style.opacity = (0.18 + 0.82 * clamp01(p * n - i)).toFixed(2);
        });
      }
    };
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        frame();
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    frame();

    // Pointer-following specular highlight on glass panels (fine pointers only)
    const fine = window.matchMedia("(pointer: fine)").matches;
    const onPointer = (e: PointerEvent) => {
      const c = (e.target as Element | null)?.closest?.<HTMLElement>(".bg-surface.border, .glass");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", `${e.clientX - r.left}px`);
      c.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    if (fine && !reduced) window.addEventListener("pointermove", onPointer, { passive: true });

    const onPop = () => {
      popNav.current = true;
    };
    window.addEventListener("popstate", onPop);

    return () => {
      cancelStart();
      stopListening();
      liveEvents.forEach((ev) => window.removeEventListener(ev, glassOn));
      window.clearTimeout(glassTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("popstate", onPop);
      mo?.disconnect();
      io?.disconnect();
      lenis?.destroy();
      setLenis(null);
      root.classList.remove("motion-on");
    };
  }, []);

  // Route change: jump to top (except back/forward and hash links) and slide the new page in.
  useLayoutEffect(() => {
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    const wasPop = popNav.current;
    popNav.current = false;
    const lenis = getLenis();
    if (lenis && !wasPop && !window.location.hash) lenis.scrollTo(0, { immediate: true, force: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.getElementById("main")?.animate(
      [
        { opacity: 0, transform: "translate3d(0,18px,0)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 520, easing: EASE },
    );
  }, [pathname]);

  return null;
}
