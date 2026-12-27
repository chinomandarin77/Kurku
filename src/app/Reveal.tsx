"use client";

import { useReducedMotion } from "@/lib/useReducedMotion";
import { useEffect, useRef, useState } from "react";

/** Envuelve contenido y lo revela (fade + slide) al entrar en viewport. */
export default function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setVisible] = useState(false);
  const reduceMotion = useReducedMotion();
  const visible = seen || reduceMotion;

  useEffect(() => {
    if (reduceMotion) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    // seguro: si el observer no dispara (navegador raro, tab en segundo
    // plano, lo que sea), el contenido no puede quedar invisible para siempre.
    const fallback = setTimeout(() => setVisible(true), 1200);
    return () => {
      io.disconnect();
      clearTimeout(fallback);
    };
  }, [reduceMotion]);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}
