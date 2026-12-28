import type { MetadataRoute } from "next";

// Instalable en el celular (Añadir a pantalla de inicio): el atleta registra
// su entreno desde la cancha sin pasar por una tienda de apps.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kurku",
    short_name: "Kurku",
    description: "Seguimiento de atletas y carga de entrenamiento para tu equipo.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ff5a36",
    lang: "es-PE",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
