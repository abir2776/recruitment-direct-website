"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Lightweight scroll animation for the whole site.
// - No animation library: one IntersectionObserver plus CSS transforms/opacity,
//   which run on the GPU and do not trigger layout.
// - Only elements below the fold are hidden, so nothing visible on first paint
//   ever flickers and page-speed scores are unaffected.
// - Respects the visitor's "reduce motion" setting.
const SELECTOR = [
  "main h2",
  ".standard-card",
  ".rd-sector-link",
  ".rd-card",
  ".process-flow > div",
  ".rd-contact-card",
  ".served-card",
  ".role-group",
  ".card-hover",
  ".rd-premium-card",
  ".compliance-list li",
  ".process-list li",
  "details",
].join(",");

export default function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/references" || pathname === "/reference-check") return;
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            el.classList.add("rd-revealed");
            observer.unobserve(el);
            // Hand the element back to its normal styles (hover effects etc.)
            // once the entrance has finished.
            window.setTimeout(() => {
              el.classList.remove("rd-reveal", "rd-revealed");
            }, 1300);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    const prepare = () => {
      const fold = window.innerHeight;
      const nodes = document.querySelectorAll<HTMLElement>(SELECTOR);
      const siblingCount = new Map<Element, number>();
      nodes.forEach((el) => {
        if (el.dataset.rdReveal) return;
        el.dataset.rdReveal = "1";
        // Leave anything already animated by its own page code alone.
        const inline = el.getAttribute("style") || "";
        if (/opacity|transform/.test(inline)) return;
        if (el.closest("nav, header.site-header, .rd-floating, [role='dialog']")) return;
        if (el.getBoundingClientRect().top < fold) return;

        const parent = el.parentElement;
        const index = parent ? siblingCount.get(parent) ?? 0 : 0;
        if (parent) siblingCount.set(parent, index + 1);
        el.style.setProperty("--rd-delay", `${Math.min(index, 5) * 60}ms`);
        // Cards in a row come in from alternating sides; headings and lone items rise straight up.
        if (el.tagName !== "H2" && parent && parent.children.length > 1) {
          el.style.setProperty("--rd-x", `${index % 2 === 0 ? -70 : 70}px`);
        }
        el.classList.add("rd-reveal");
        observer.observe(el);
      });
    };

    // Step-by-step workflows light up one after another, like a live pipeline.
    const timers: number[] = [];
    const flowObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          flowObserver.unobserve(entry.target);
          const steps = Array.from(entry.target.children).filter((c) => c.tagName === "DIV");
          steps.forEach((step, i) => {
            timers.push(window.setTimeout(() => step.classList.add("rd-lit"), 200 + i * 150));
          });
        }
      },
      { rootMargin: "0px 0px -20% 0px", threshold: 0.3 }
    );
    document.querySelectorAll(".process-flow").forEach((f) => flowObserver.observe(f));

    // Buttons: black on light backgrounds, white on dark ones. Work out which
    // by looking at the first ancestor that paints a background.
    const BUTTONS = "main form button[type='submit'], .rd-btn, .btn, .btn-gold, .rd-btn-gold, .rd-btn-outline, .btn-primary, .btn-secondary, .btn-saas, .btn-ai-cta, .standard-cta-btn, .rd-contact-card-btn, .rd-cta";
    const isDark = (el: Element) => {
      let node: Element | null = el.parentElement;
      while (node && node !== document.documentElement) {
        const cs = getComputedStyle(node);
        const img = cs.backgroundImage;
        if (img && img !== "none" && !/gradient/.test(img)) return true;
        const source = img && /gradient/.test(img) ? img : cs.backgroundColor;
        const m = source.match(/rgba?\(([^)]+)\)/);
        if (m) {
          const [r, g, b, a = "1"] = m[1].split(",").map((v) => v.trim());
          if (Number(a) > 0.5) return (0.2126 * +r + 0.7152 * +g + 0.0722 * +b) / 255 < 0.45;
        }
        node = node.parentElement;
      }
      return false;
    };
    const tone = () => {
      document.querySelectorAll<HTMLElement>(BUTTONS).forEach((b) => {
        if (b.closest("nav, [role='dialog'], .rd-floating")) return;
        b.classList.add("rd-tone");
        b.classList.toggle("rd-on-dark", isDark(b));
      });
    };

    // Run after the page has painted, then once more for late content.
    const t1 = window.setTimeout(() => { prepare(); tone(); }, 50);
    const t2 = window.setTimeout(() => { prepare(); tone(); }, 1200);
    const t3 = window.setTimeout(tone, 3000);

    // 3D tilt on the sector image cards (desktop mouse only).
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.(".rd-sector-card") as HTMLElement | null;
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
        card.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
        card.style.setProperty("--gx", `${x * 100}%`);
        card.style.setProperty("--gy", `${y * 100}%`);
      });
    };
    const onLeave = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.(".rd-sector-card") as HTMLElement | null;
      if (!card) return;
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    };
    if (fine) {
      document.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerout", onLeave, { passive: true });
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
      observer.disconnect();
      flowObserver.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [pathname]);

  return null;
}
