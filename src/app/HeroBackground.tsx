"use client";

import { useReducedMotion } from "@/lib/useReducedMotion";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const IMAGES = [
  { src: "/hero/peru-aerial.jpg", alt: "Flota ILCA de Perú vista desde arriba" },
  { src: "/hero/fleet-start.jpg", alt: "Salida de regata ILCA con múltiples países" },
  { src: "/hero/action-spray.jpg", alt: "Regatista ILCA planeando entre la espuma" },
  { src: "/hero/cenida-cate.jpg", alt: "Ceñida entre dos ILCA de Perú" },
  {
    src: "/hero/adelante-luca-maio-brasil.jpg",
    alt: "Flota ILCA en el Campeonato Centro y Sudamericano, Veleiros do Sul",
  },
  { src: "/hero/con-mi-viejo-snipe.jpg", alt: "Tripulación de Snipe en regata" },
  { src: "/hero/navegando-sunset.jpg", alt: "Flota navegando al atardecer" },
  {
    src: "/hero/partida-mundial-lightning-finlandia.jpg",
    alt: "Salida del Mundial de Lightning en Finlandia",
  },
];

/** Imagen que el cursor "revela" bajo la calma del carrusel de arriba.
 *  null = función apagada (todavía no hay foto definida para esto). */
const SPOTLIGHT_IMAGE: string | null = null;
const SPOTLIGHT_R = 240;

function SpotlightReveal({
  image,
  cursorX,
  cursorY,
}: {
  image: string;
  cursorX: number;
  cursorY: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [maskUrl, setMaskUrl] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const onResize = () => {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // el tamaño puede no estar seteado aún en el primer render (SSR->hydration)
    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createRadialGradient(
      cursorX,
      cursorY,
      0,
      cursorX,
      cursorY,
      SPOTLIGHT_R,
    );
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,255,1)");
    gradient.addColorStop(0.6, "rgba(255,255,255,0.75)");
    gradient.addColorStop(0.75, "rgba(255,255,255,0.4)");
    gradient.addColorStop(0.88, "rgba(255,255,255,0.12)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cursorX, cursorY, SPOTLIGHT_R, 0, Math.PI * 2);
    ctx.fill();

    setMaskUrl(canvas.toDataURL());
  }, [cursorX, cursorY]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-none"
        style={{ display: "none" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url(${image})`,
          WebkitMaskImage: maskUrl ? `url(${maskUrl})` : undefined,
          maskImage: maskUrl ? `url(${maskUrl})` : undefined,
          WebkitMaskSize: "100% 100%",
          maskSize: "100% 100%",
          opacity: maskUrl ? 1 : 0,
        }}
        aria-hidden
      />
    </>
  );
}

export default function HeroBackground() {
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();
  const [cursor, setCursor] = useState({ x: -999, y: -999 });
  const mouse = useRef({ x: -999, y: -999 });
  const smooth = useRef({ x: -999, y: -999 });
  const rafRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => {
      setActive((i) => (i + 1) % IMAGES.length);
    }, 6000);
    return () => clearInterval(id);
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion || !SPOTLIGHT_IMAGE) return;

    const onMove = (e: MouseEvent) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
    };
    window.addEventListener("mousemove", onMove);

    const tick = () => {
      smooth.current.x += (mouse.current.x - smooth.current.x) * 0.1;
      smooth.current.y += (mouse.current.y - smooth.current.y) * 0.1;
      setCursor({ x: smooth.current.x, y: smooth.current.y });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [reduceMotion]);

  return (
    <>
      {IMAGES.map((img, i) => (
        <Image
          key={img.src}
          src={img.src}
          alt={img.alt}
          fill
          priority={i === 0}
          className={`object-cover transition-opacity duration-[1500ms] ease-in-out ${
            i === active ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      {!reduceMotion && SPOTLIGHT_IMAGE && (
        <SpotlightReveal
          image={SPOTLIGHT_IMAGE}
          cursorX={cursor.x}
          cursorY={cursor.y}
        />
      )}
    </>
  );
}
