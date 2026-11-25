import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "5150 Tracker — Preparación Cartagena",
    short_name: "5150 Tracker",
    description: "Seguimiento de entrenamiento híbrido y triatlón 5150",
    start_url: "/",
    display: "standalone",
    background_color: "#0c0e13",
    theme_color: "#c7b59d",
    icons: [
      {
        src: "/icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
