"use client";

import Link from "next/link";
import { useRef, useEffect } from "react";
import "./concept-c.css";

// Plates in profile view: label, height, width in SVG units, y-start (viewBox 0 0 1000 200)
const PLATE_DATA = [
  { label: "RUTINAS",  h: 160, w: 17, y0: 20 },
  { label: "SESIONES", h: 130, w: 17, y0: 35 },
  { label: "MÉTRICAS", h: 100, w: 15, y0: 50 },
  { label: "FINANZAS", h:  74, w: 13, y0: 63 },
] as const;

// Staggered leader-line anchor positions for right-side labels
const LABEL_ANC = [
  { x: 913, y: 8  },
  { x: 933, y: 24 },
  { x: 953, y: 40 },
  { x: 970, y: 56 },
] as const;

// Pre-compute absolute x coords for each plate on both sides (module level, immutable)
const PLATES = (() => {
  let rx = 828;
  let lx = 172;
  return PLATE_DATA.map((p) => {
    const result = {
      ...p,
      rx1: rx,
      rx2: rx + p.w,
      lx1: lx - p.w,
      lx2: lx,
      rcx: rx + p.w / 2,
    };
    rx = result.rx2;
    lx = result.lx1;
    return result;
  });
})();

export function HeroConceptC() {
  const barWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mqPointer = window.matchMedia(
      "(hover: hover) and (min-width: 1024px)",
    );
    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mqPointer.matches || mqReduced.matches) return;

    let raf = 0;
    let target = 0;
    let current = 0;
    let running = true;

    const stop = (): void => { running = false; cancelAnimationFrame(raf); };

    const onMove = (e: MouseEvent): void => {
      target = ((e.clientY / window.innerHeight) * 2 - 1) * 2;
    };
    const tick = (): void => {
      if (!running) return;
      current += (target - current) * 0.06;
      const el = barWrapRef.current;
      if (el) el.style.transform = `rotate(${current.toFixed(3)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    const onVis = (): void => {
      if (document.hidden) stop();
      else { running = true; raf = requestAnimationFrame(tick); }
    };
    const onReducedChange = (): void => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        stop();
        if (barWrapRef.current) barWrapRef.current.style.transform = "";
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    mqReduced.addEventListener("change", onReducedChange);
    raf = requestAnimationFrame(tick);

    return () => {
      stop();
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      mqReduced.removeEventListener("change", onReducedChange);
    };
  }, []);

  return (
    <section className="hero-c" data-screen-label="01 Hero">
      <div className="hero-c__grid" aria-hidden="true" />

      <div className="hero-c__inner">
        {/* Ficha técnica */}
        <div className="hero-c__ficha" aria-hidden="true">
          <span className="hero-c__idx">01</span>
          <span className="hero-c__sep" />
          <span>9.93° N · 84.08° O</span>
          <span className="hero-c__sep" />
          <span>SISTEMA OPERATIVO DEL ENTRENADOR</span>
        </div>

        {/* Stage: contiene h1, barra y lede/CTA */}
        <div className="hero-c__stage">
          {/* h1 real (no display:contents) — palabras posicionadas dentro */}
          <h1 className="hero-c__h1">
            <span className="hero-c__word hero-c__word--fuerza">FUERZA</span>
            <span className="hero-c__word hero-c__word--orden">ORDEN</span>
            <span className="hero-c__word hero-c__word--escala">ESCALA</span>
          </h1>

          {/* Barra olímpica: perfil con discos apilados */}
          <div className="hero-c__bar-wrap" ref={barWrapRef} aria-hidden="true">
            <svg
              className="hero-c__barbell"
              viewBox="0 0 1000 200"
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label="Barra olímpica decorativa"
            >
              <title>Barra olímpica decorativa</title>

              {/* Shaft */}
              <rect x="0" y="93" width="1000" height="14" className="hero-c__shaft" />

              {/* Knurl marks — grip area */}
              <line x1="210" y1="93" x2="790" y2="93" className="hero-c__knurl" strokeDasharray="4 8" />
              <line x1="210" y1="100" x2="790" y2="100" className="hero-c__knurl" strokeDasharray="4 8" strokeDashoffset="6" />
              <line x1="210" y1="107" x2="790" y2="107" className="hero-c__knurl" strokeDasharray="4 8" />

              {/* Collars */}
              <rect x="181" y="80" width="10" height="40" className="hero-c__collar" />
              <rect x="809" y="80" width="10" height="40" className="hero-c__collar" />

              {/* Left plates (decorative, no labels) */}
              {PLATES.map((p, i) => (
                <path
                  key={`lp-${p.label}`}
                  d={`M ${p.lx1} ${p.y0} L ${p.lx2} ${p.y0} L ${p.lx2} ${p.y0 + p.h} L ${p.lx1} ${p.y0 + p.h} Z`}
                  pathLength="1"
                  className={`hero-c__plate hero-c__plate--${i + 1}`}
                />
              ))}

              {/* Right plates */}
              {PLATES.map((p, i) => (
                <path
                  key={`rp-${p.label}`}
                  d={`M ${p.rx1} ${p.y0} L ${p.rx2} ${p.y0} L ${p.rx2} ${p.y0 + p.h} L ${p.rx1} ${p.y0 + p.h} Z`}
                  pathLength="1"
                  className={`hero-c__plate hero-c__plate--${i + 1}`}
                />
              ))}

              {/* Leader lines (right only) */}
              {PLATES.map((p, i) => (
                <line
                  key={`ll-${p.label}`}
                  x1={p.rcx} y1={p.y0}
                  x2={LABEL_ANC[i].x} y2={LABEL_ANC[i].y}
                  className={`hero-c__leader hero-c__leader--${i + 1}`}
                />
              ))}

              {/* Labels right */}
              {PLATES.map((p, i) => (
                <text
                  key={`lt-${p.label}`}
                  x={LABEL_ANC[i].x + 2}
                  y={LABEL_ANC[i].y}
                  dominantBaseline="auto"
                  className={`hero-c__disc-lbl hero-c__disc-lbl--${i + 1}`}
                >
                  {p.label}
                </text>
              ))}
            </svg>
          </div>

          {/* Lede + CTA */}
          <div className="hero-c__bottom">
            <p className="hero-c__lede">
              El sistema operativo del entrenador profesional. Rutinas, sesiones
              offline, métricas de cliente y finanzas en una sola línea de
              trabajo.{" "}
              <strong>No es una app de fitness. Es tu negocio entero.</strong>
            </p>
            <div className="hero-c__cta-row">
              <Link href="/registrarse" className="btn" data-hover>
                ¡Iniciar!<span className="arrow">↗</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
