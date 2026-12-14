"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./hero.css";

/* ─── Tipos ──────────────────────────────────────────────── */

type Clip = {
  src: string;
  name: string;
  sets: string;
  reps: number;
  rpe: number;
};

/* ─── Clips elegidos: movimientos potentes, buena visualidad ─ */

const CLIPS: Clip[] = [
  {
    src: "/exercise-videos/conventional-deadlift.mp4",
    name: "Peso Muerto",
    sets: "5×5",
    reps: 5,
    rpe: 9,
  },
  {
    src: "/exercise-videos/barbell-bench-press.mp4",
    name: "Press Banca",
    sets: "4×8",
    reps: 8,
    rpe: 8,
  },
  {
    src: "/exercise-videos/barbell-bent-over-row.mp4",
    name: "Remo con Barra",
    sets: "4×10",
    reps: 10,
    rpe: 7,
  },
  {
    src: "/exercise-videos/overhead-press.mp4",
    name: "Press Hombro",
    sets: "4×6",
    reps: 6,
    rpe: 8,
  },
];

/* ─── Helpers ─────────────────────────────────────────────── */

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function categoryLabel(rpe: number): string {
  if (rpe >= 9) return "FUERZA MAX";
  if (rpe >= 8) return "HIPERTROFIA";
  return "VOLUMEN";
}

/* ═══════════════════════════════════════════════════════════
   COMPONENTE PRINCIPAL
   ═══════════════════════════════════════════════════════════ */

export function HeroSection() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  /**
   * isPlayingRef: ref (no estado) para evitar re-renders en callbacks
   * de visibilitychange y mousemove. Se actualiza en IO + visibilitychange.
   */
  const isPlayingRef = useRef(false);

  const [clipIdx, setClipIdx] = useState(0);
  const [repCount, setRepCount] = useState(1);
  const [sessionSec, setSessionSec] = useState(0);

  const clip: Clip = CLIPS[clipIdx] ?? CLIPS[0];
  const displayRep = ((repCount - 1) % clip.reps) + 1;

  /* ── Ticker: contador de reps + temporizador de sesión ─── */
  useEffect(() => {
    // Ambos intervalos corren siempre; solo actualizan estado si isPlayingRef = true.
    // Así el timer se pausa automáticamente cuando el panel está fuera de viewport
    // o la pestaña está oculta — sin necesidad de limpiar/recrear los intervalos.
    const repInterval = setInterval(() => {
      if (!isPlayingRef.current) return;
      setRepCount((c) => c + 1);
    }, 1800);

    const sesInterval = setInterval(() => {
      if (!isPlayingRef.current) return;
      setSessionSec((s) => s + 1);
    }, 1000);

    return () => {
      clearInterval(repInterval);
      clearInterval(sesInterval);
    };
  }, []); // sin deps: se monta una sola vez

  /* ── IntersectionObserver: pre-carga + play/pause ─────── */
  useEffect(() => {
    const panel = panelRef.current;
    const video = videoRef.current;
    if (!panel || !video) return;
    if (prefersReducedMotion()) return; // CSS oculta el video; no cargar nada

    // FIX 2: en móvil el panel vive debajo del fold (top:100svh en CSS).
    // No usar rootMargin expansivo — ese disparaba la carga en el primer paint.
    // En móvil: IO único, threshold 0.45 → solo carga/reproduce cuando el usuario
    // haya scrolleado y tenga el 45 % del panel en vista.
    const isMobile =
      typeof window !== "undefined" && window.innerWidth < 768;

    if (isMobile) {
      const io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            // Setear src aquí es el primer y único momento de descarga en móvil
            if (!video.src) {
              video.src = CLIPS[0].src;
              video.load();
            }
            video
              .play()
              .then(() => {
                isPlayingRef.current = true;
              })
              .catch(() => {
                isPlayingRef.current = false;
              });
          } else {
            video.pause();
            isPlayingRef.current = false;
          }
        },
        { threshold: 0.45 },
      );
      io.observe(panel);
      return () => io.disconnect();
    }

    // Desktop: dos IOs — pre-carga anticipada + play/pause
    const ioLoad = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        video.src = CLIPS[0].src;
        video.load();
        ioLoad.disconnect();
      },
      { rootMargin: "50% 0px" },
    );

    const ioPlay = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video
            .play()
            .then(() => {
              isPlayingRef.current = true;
            })
            .catch(() => {
              isPlayingRef.current = false;
            });
        } else {
          video.pause();
          isPlayingRef.current = false;
        }
      },
      { threshold: 0.3 },
    );

    ioLoad.observe(panel);
    ioPlay.observe(panel);

    return () => {
      ioLoad.disconnect();
      ioPlay.disconnect();
    };
  }, []); // sin deps: solo se crea una vez

  /* ── Visibilidad de pestaña: pausa/reanuda el vídeo ──────  */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleVis = () => {
      if (document.hidden) {
        video.pause();
        // isPlayingRef permanece true: se reanuda al volver
      } else if (isPlayingRef.current) {
        video.play().catch(() => {});
      }
    };

    document.addEventListener("visibilitychange", handleVis);
    return () => document.removeEventListener("visibilitychange", handleVis);
  }, []); // sin deps: accede a isPlayingRef.current en tiempo de ejecución

  /* ── Vídeo terminado → siguiente clip ─────────────────── */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleEnded = () => {
      setClipIdx((prev) => (prev + 1) % CLIPS.length);
      setRepCount(1); // reinicia el contador de reps por serie
    };

    video.addEventListener("ended", handleEnded);
    return () => video.removeEventListener("ended", handleEnded);
  }, []); // functional update en setClipIdx: sin stale closure

  /* ── Cambio de clip → actualiza src e reproduce ─────────── */
  useEffect(() => {
    if (clipIdx === 0) return; // clip inicial lo setea ioLoad
    const video = videoRef.current;
    if (!video || prefersReducedMotion()) return;

    const nextSrc = CLIPS[clipIdx]?.src ?? CLIPS[0].src;
    video.src = nextSrc;
    if (isPlayingRef.current) {
      video.play().catch(() => {});
    }
  }, [clipIdx]);

  /* ── PC animado: parallax de HUD con gate de rAF ────────── */
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || typeof window === "undefined") return;
    if (!window.matchMedia("(hover: hover) and (min-width: 1024px)").matches)
      return;

    let rafId = 0;
    let lx = 0;
    let ly = 0;

    const onMove = (e: MouseEvent) => {
      lx = e.clientX;
      ly = e.clientY;
      if (rafId) return; // gate: un update por frame
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const r = panel.getBoundingClientRect();
        // Variables CSS: 0 = borde izquierdo/superior, 1 = derecho/inferior
        panel.style.setProperty("--mx", String((lx - r.left) / r.width));
        panel.style.setProperty("--my", String((ly - r.top) / r.height));
      });
    };

    panel.addEventListener("mousemove", onMove);
    return () => {
      panel.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  /* ── Formato del temporizador de sesión ─────────────────── */
  const mins = String(Math.floor(sessionSec / 60)).padStart(2, "0");
  const secs = String(sessionSec % 60).padStart(2, "0");

  /* ══════════════════════════════════════════════════════════
     RENDER
     ══════════════════════════════════════════════════════════ */

  return (
    <section className="hero-b" data-screen-label="01 Hero B">
      {/* Grid decorativo de fondo */}
      <div className="hero-b__bg-grid" aria-hidden />

      {/* ─── Columna izquierda: título + contenido ─────────── */}
      <div className="hero-b__left">
        <h1 className="hero-b__title">
          <span className="hero-b__title-line">
            <span className="hero-b__title-word">FUERZA</span>
          </span>
          <span className="hero-b__title-line">
            <span className="hero-b__title-word hero-b__title-word--outline">
              ORDEN
            </span>
          </span>
          <span className="hero-b__title-line">
            {/* ESCALA: en desktop se solapará con el panel de vídeo */}
            <span className="hero-b__title-word hero-b__title-word--blue">
              ESCALA
            </span>
          </span>
        </h1>

        <div className="hero-b__bottom">
          <p className="hero-b__lede">
            El sistema operativo del entrenador profesional. Rutinas, sesiones
            offline, métricas de cliente y finanzas en una sola línea de
            trabajo.{" "}
            <strong>No es una app de fitness. Es tu negocio entero.</strong>
          </p>
          <div className="hero-b__concept-label" aria-hidden>
            Hecho en Costa Rica
          </div>
          <div className="hero-b__cta-row">
            <Link href="/registrarse" className="btn">
              ¡Iniciar! <span className="arrow">↗</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ─── Panel de vídeo (derecha en desktop, abajo en móvil) ─ */}
      <div
        className="hero-b__panel"
        ref={panelRef}
        role="img"
        aria-label="Atleta realizando ejercicios de fuerza: peso muerto, press banca, remo y press hombro"
      >
        {/* Poster estático — siempre visible como base; oculto por el vídeo al cargar */}
        <div className="hero-b__poster" aria-hidden />

        {/*
          Vídeo sin src inicial: el IO (ioLoad) lo setea imperativament cuando
          el panel se acerca al viewport, garantizando preload="none" real.
          aria-hidden: la descripción vive en el role="img" del panel padre.
        */}
        <video
          ref={videoRef}
          className="hero-b__video"
          muted
          playsInline
          preload="none"
          aria-hidden
        />

        {/* Tratamiento cinematográfico: viñeta + tinte azul + líneas de escaneo */}
        <div className="hero-b__film-overlay" aria-hidden />

        {/* HUD de telemetría deportiva */}
        <div className="hero-b__hud" aria-hidden>
          {/* Escuadras de visor */}
          <div className="hero-b__corner hero-b__corner--tl" />
          <div className="hero-b__corner hero-b__corner--tr" />
          <div className="hero-b__corner hero-b__corner--bl" />
          <div className="hero-b__corner hero-b__corner--br" />

          {/* Barra superior: indicador REC + timecode */}
          <div className="hero-b__hud-top">
            <span className="hero-b__rec">
              <span className="hero-b__rec-dot" />
              REC
            </span>
            <span className="hero-b__tc">
              TC&nbsp;
              <span className="hero-b__tc-time">
                {mins}:{secs}
              </span>
            </span>
          </div>

          {/*
            Nombre del ejercicio — el key hace que React remonte el div
            al cambiar de clip, disparando la animación CSS de nuevo.
          */}
          <div
            key={`name-${clipIdx}`}
            className="hero-b__exercise-name"
          >
            {clip.name.toUpperCase()}
          </div>

          {/* Strip de estadísticas */}
          <div className="hero-b__hud-bottom">
            <div className="hero-b__stat">
              <span className="hero-b__stat-label">SERIES</span>
              <span className="hero-b__stat-value">{clip.sets}</span>
            </div>
            <div className="hero-b__stat">
              <span className="hero-b__stat-label">RPE</span>
              <span className="hero-b__stat-value">{clip.rpe}</span>
            </div>
            <div className="hero-b__stat">
              <span className="hero-b__stat-label">REP</span>
              <span className="hero-b__stat-value hero-b__stat-value--live">
                {displayRep}
              </span>
            </div>
          </div>
        </div>

        {/* Badge de categoría — keyed para reanimar en cambio de clip */}
        <div
          key={`cat-${clipIdx}`}
          className="hero-b__cat-badge"
          aria-hidden
        >
          {categoryLabel(clip.rpe)}
        </div>
      </div>
    </section>
  );
}
