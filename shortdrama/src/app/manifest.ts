import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ShortDrama — вертикальные мини-сериалы",
    short_name: "ShortDrama",
    description: "Вертикальные мини-сериалы: серии по 1–3 минуты прямо на телефоне.",
    lang: "ru",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0a0b",
    theme_color: "#0a0a0b",
    categories: ["entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Каталог", url: "/catalog", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Избранное", url: "/favorites", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
