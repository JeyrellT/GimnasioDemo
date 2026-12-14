"use client";

// -----------------------------------------------------------------------------
// TEMPORAL — selector de conceptos de portada para revisión.
// /?hero=a | b | c  muestra cada concepto; sin parámetro, la portada original.
// Se elimina al elegir el concepto ganador (queda solo ese).
// -----------------------------------------------------------------------------
import { useEffect, useState } from "react";
import { HeroConceptA } from "./hero-concepts/concept-a";
import { HeroConceptB } from "./hero-concepts/concept-b";
import { HeroConceptC } from "./hero-concepts/concept-c";
import { HeroOriginal } from "./hero-concepts/hero-original";

type Variant = "original" | "a" | "b" | "c";

export function HeroSection() {
  const [variant, setVariant] = useState<Variant | null>(null);

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("hero");
    setVariant(v === "a" || v === "b" || v === "c" ? v : "original");
  }, []);

  if (variant === null) return <section className="hero" aria-hidden />;
  if (variant === "a") return <HeroConceptA />;
  if (variant === "b") return <HeroConceptB />;
  if (variant === "c") return <HeroConceptC />;
  return <HeroOriginal />;
}
