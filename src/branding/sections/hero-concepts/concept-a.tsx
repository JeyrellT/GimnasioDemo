"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./concept-a.css";

// ---------------------------------------------------------------------------
// Hook: temporizador de descanso (ticks en cliente, 90 → 0 → loop)
// Se inicia en 72s para verse como "ya corriendo" al cargar.
// ---------------------------------------------------------------------------
function useRestTimer(): number {
  const [secs, setSecs] = useState(72);
  useEffect(() => {
    const id = setInterval(() => setSecs((s) => (s <= 1 ? 90 : s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  return secs;
}

// ---------------------------------------------------------------------------
// Paralaje de puntero para el cockpit.
// Solo se activa en PC con puntero real y sin reduced-motion.
// - rAF pausado cuando el stage sale del viewport (IntersectionObserver)
// - rAF pausado cuando la pestaña pierde visibilidad
// - Escribe --tx/--ty en cada .hero-a__card (compositor, no layout)
// - Rota el stage vía perspective (transform en el contenedor padre)
// ---------------------------------------------------------------------------
const DEPTHS: readonly number[] = [1.0, 0.65, 0.35, 0.8, 0.5];

function useCockpitParallax() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([
    null,
    null,
    null,
    null,
    null,
  ]);

  useEffect(() => {
    // Doble candado: PC con puntero real + sin reduced-motion
    const mq = window.matchMedia(
      "(min-width: 1024px) and (hover: hover) and (prefers-reduced-motion: no-preference)",
    );
    if (!mq.matches) return;

    const stage = stageRef.current;
    if (!stage) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let raf = 0;
    let inView = true;
    let tabVisible = true;

    // Normaliza [-1, 1] relativo al centro del stage
    const onMove = (e: MouseEvent) => {
      const r = stage.getBoundingClientRect();
      targetX = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      targetY = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    };

    const tick = () => {
      // Lerp suave
      currentX += (targetX - currentX) * 0.07;
      currentY += (targetY - currentY) * 0.07;

      // Tilt del stage (perspectiva 3D)
      stage.style.transform = `perspective(900px) rotateY(${(currentX * 5).toFixed(3)}deg) rotateX(${(currentY * -3).toFixed(3)}deg)`;

      // Paralaje individual por depth — solo escribe custom props (compositor)
      for (let i = 0; i < cardRefs.current.length; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const depth = DEPTHS[i] ?? 1;
        card.style.setProperty("--tx", (currentX * depth * 20).toFixed(2));
        card.style.setProperty("--ty", (currentY * depth * 14).toFixed(2));
      }

      raf = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (raf === 0 && inView && tabVisible) {
        raf = requestAnimationFrame(tick);
      }
    };
    const stopLoop = () => {
      if (raf !== 0) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onVisibility = () => {
      tabVisible = document.visibilityState === "visible";
      tabVisible ? startLoop() : stopLoop();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry?.isIntersecting ?? false;
        inView ? startLoop() : stopLoop();
      },
      { threshold: 0, rootMargin: "35%" },
    );
    io.observe(stage);

    window.addEventListener("mousemove", onMove);
    document.addEventListener("visibilitychange", onVisibility);
    startLoop();

    return () => {
      io.disconnect();
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
      stopLoop();
    };
  }, []);

  return { stageRef, cardRefs };
}

// ---------------------------------------------------------------------------
// Componente principal
// ---------------------------------------------------------------------------
export function HeroConceptA() {
  const secs = useRestTimer();
  const { stageRef, cardRefs } = useCockpitParallax();

  const mins = Math.floor(secs / 60);
  const dispSecs = secs % 60;
  const timerLabel = `${String(mins).padStart(2, "0")}:${String(dispSecs).padStart(2, "0")}`;

  return (
    <section className="hero-a" aria-label="Blackline Fitness — portada">
      {/* Decoradores de fondo */}
      <div className="hero-a__grid" aria-hidden="true" />
      <div className="hero-a__glow" aria-hidden="true" />

      <div className="hero-a__inner">
        {/* ── IZQUIERDA: título + lede + CTA ── */}
        <div className="hero-a__left">
          <h1 className="hero-a__title">
            <span className="hero-a__title-line">
              <span className="hero-a__title-word">FUERZA</span>
            </span>
            <span className="hero-a__title-line">
              <span className="hero-a__title-word hero-a__title-outline">
                ORDEN
              </span>
            </span>
            <span className="hero-a__title-line">
              <span className="hero-a__title-word hero-a__title-blue">
                ESCALA
              </span>
            </span>
          </h1>

          <p className="hero-a__lede">
            El sistema operativo del entrenador profesional. Rutinas, sesiones
            offline, métricas de cliente y finanzas en una sola línea de
            trabajo.{" "}
            <strong>No es una app de fitness. Es tu negocio entero.</strong>
          </p>

          <div className="hero-a__cta">
            <Link href="/registrarse" className="btn">
              ¡Iniciar! <span className="arrow">↗</span>
            </Link>
          </div>
        </div>

        {/* ── DERECHA: cockpit (desktop 768px+) ──
            aria-hidden porque es decorativo; el lede describe el producto.  */}
        <div className="hero-a__cockpit" ref={stageRef} aria-hidden="true">
          {/* Glow de fondo que respira detrás del cluster (CSS only, reduced-motion: off) */}
          <div className="hero-a__cockpit-pulse" aria-hidden="true" />

          {/* Tarjeta 0 — Rutina del día (depth 1.0, frente) */}
          <div
            className="hero-a__card hero-a__card--routine"
            ref={(el) => {
              cardRefs.current[0] = el;
            }}
          >
            <div className="hero-a__card-inner">
              <div className="hero-a__card-label">
                <span className="hero-a__dot hero-a__dot--blue" />
                Día 3 · Pecho + Tríceps
              </div>
              <div className="hero-a__card-sub">Hoy · 5 ejercicios</div>
              <ul className="hero-a__routine-list">
                <li>
                  <span className="hero-a__set">4×8</span> Press banca con
                  barra
                </li>
                <li>
                  <span className="hero-a__set">3×12</span> Vuelo con poleas
                </li>
                <li>
                  <span className="hero-a__set">4×6</span> Press inclinado
                  mancuernas
                </li>
                <li>
                  <span className="hero-a__set">3×15</span> Jalón tríceps en
                  polea
                </li>
              </ul>
            </div>
          </div>

          {/* Tarjeta 1 — Timer de descanso (depth 0.65) */}
          <div
            className="hero-a__card hero-a__card--timer"
            ref={(el) => {
              cardRefs.current[1] = el;
            }}
          >
            <div className="hero-a__card-inner">
              <div className="hero-a__timer-label">Descanso</div>
              {/* aria-live="off": es decorativo, el screen reader no lo anuncia */}
              <div className="hero-a__timer-display" aria-live="off">
                {timerLabel}
              </div>
              <div className="hero-a__timer-next">Siguiente serie →</div>
            </div>
          </div>

          {/* Tarjeta 4 — Sesión completada offline (depth 0.5) */}
          <div
            className="hero-a__card hero-a__card--offline"
            ref={(el) => {
              cardRefs.current[4] = el;
            }}
          >
            <div className="hero-a__card-inner">
              <div className="hero-a__offline-check">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="8"
                    cy="8"
                    r="7"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M5 8.5l2 2 4-4"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Sesión completada</span>
              </div>
              <div className="hero-a__offline-meta">
                5 sets · 2h 14min · <em>offline</em>
              </div>
            </div>
          </div>

          {/* Tarjeta 2 — Métricas de cliente (depth 0.35, atrás) */}
          <div
            className="hero-a__card hero-a__card--metric"
            ref={(el) => {
              cardRefs.current[2] = el;
            }}
          >
            <div className="hero-a__card-inner">
              <div className="hero-a__metric-header">
                <span className="hero-a__client-name">Luis M.</span>
                <span className="hero-a__metric-delta">↑ 8%</span>
              </div>
              <div className="hero-a__metric-label">Adherencia este mes</div>
              <div className="hero-a__progress-bar">
                <div
                  className="hero-a__progress-fill"
                  style={{ width: "73%" }}
                />
              </div>
              <div className="hero-a__metric-value">73%</div>
            </div>
          </div>

          {/* Tarjeta 3 — Cobro mensual en ₡ (depth 0.8) */}
          <div
            className="hero-a__card hero-a__card--billing"
            ref={(el) => {
              cardRefs.current[3] = el;
            }}
          >
            <div className="hero-a__card-inner">
              <div className="hero-a__billing-amount">₡185,000</div>
              <div className="hero-a__billing-period">/ mes</div>
              <div className="hero-a__billing-status">
                <span className="hero-a__dot hero-a__dot--green" />
                Al día
              </div>
            </div>
          </div>
        </div>

        {/* ── CHIP STRIP (sólo móvil <768px) ──
            Wrapper con fade mask en el borde derecho para señalar el scroll. */}
        <div className="hero-a__chips-wrap" aria-hidden="true">
          <div className="hero-a__chips">
            <div className="hero-a__chip hero-a__chip--timer">
              <span className="hero-a__chip-label">Descanso</span>
              <span className="hero-a__chip-val">{timerLabel}</span>
            </div>
            <div className="hero-a__chip hero-a__chip--billing">
              <span className="hero-a__chip-val">₡185,000</span>
              <span className="hero-a__chip-label">/ mes</span>
            </div>
            <div className="hero-a__chip hero-a__chip--check">
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="7"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M5 8.5l2 2 4-4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="hero-a__chip-label">Sesión offline</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
