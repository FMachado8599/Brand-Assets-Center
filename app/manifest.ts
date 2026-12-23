import type { MetadataRoute } from "next";

/**
 * La app instalada en el celular (PWA): en iPhone, Safari → Compartir → Agregar a inicio; en Android,
 * Chrome la ofrece sola. Abre en /celu (Acceso, Jam y Rest), en pantalla completa y sin la barra del
 * navegador. Es pública a propósito (ver middleware.ts): Safari la pide sin las cookies de la sesión.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/celu",
    name: "Herramientas",
    short_name: "Herramientas",
    description: "Acceso, el Jam y Rest, en el celular.",
    lang: "es",
    start_url: "/celu",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ebe7dd",
    theme_color: "#ebe7dd",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // El ícono ya es un cuadrado lleno con la marca al centro: sirve recortado en círculo (Android).
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
