"use client";

import { useEffect, useRef } from "react";

// Animated figures band for the homepage. Numbers count up the first time the
// band scrolls into view (requestAnimationFrame, no library). Visitors who
// prefer reduced motion see the final figures straight away.
const STATS: { value: number; suffix: string; label: string; fixed?: boolean }[] = [
  { value: 20, suffix: "+", label: "Years Supplying UK Employers" },
  { value: 350, suffix: "+", label: "Towns and Cities Covered" },
  { value: 10, suffix: "", label: "Specialist Sectors" },
  { value: 24, suffix: "/7", label: "Online Staff Ordering", fixed: true },
];

const BADGES = [
  "REC Corporate Member",
  "ISO 9001:2015 Certified",
  "Cyber Essentials Certified",
  "Framework-Approved Supplier",
  "Established 2006",
];

export default function StatsBand() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const nums = Array.from(root.querySelectorAll<HTMLElement>("[data-count]"));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      nums.forEach((n) => (n.textContent = n.dataset.count ?? ""));
      return;
    }
    const run = () => {
      const start = performance.now();
      const duration = 500;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 2);
        nums.forEach((n) => {
          const target = Number(n.dataset.count);
          n.textContent = String(Math.round(target * eased));
        });
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      root.classList.add("is-live");
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.2, rootMargin: "0px 0px -25% 0px" }
    );
    io.observe(root);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} className="rd-stats" aria-label="Recruitment Direct in numbers">
      <div className="rd-stats-grid" aria-hidden="true">
        {STATS.map((s) => (
          <div key={s.label} className="rd-stat">
            <svg className="rd-stat-ring" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="58" className="rd-ring-orbit" pathLength={100} />
              <circle cx="60" cy="60" r="50" className="rd-ring-track" />
              <circle cx="60" cy="60" r="50" className="rd-ring-fill" pathLength={100} />
            </svg>
            <div className="rd-stat-value">
              {s.fixed ? <span>{s.value}</span> : <span data-count={s.value}>0</span>}
              <span className="rd-stat-suffix">{s.suffix}</span>
            </div>
            <div className="rd-stat-label">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="rd-marquee" aria-hidden="true">
        <div className="rd-marquee-track">
          {[...BADGES, ...BADGES].map((b, i) => (
            <span key={i} className="rd-marquee-item">{b}</span>
          ))}
        </div>
      </div>
      <p className="sr-only">{STATS.map((s) => `${s.value}${s.suffix} ${s.label}`).join(", ")}. {BADGES.join(", ")}</p>
    </section>
  );
}
