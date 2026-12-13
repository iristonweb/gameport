import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GAMEPORT - мониторинг survival-серверов",
    short_name: "GAMEPORT",
    description: "Живой мониторинг Rust, DayZ, CS2 и других. Онлайн, пинг, история, автодонат, Premium.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0A0A0B",
    theme_color: "#FF6A00",
    categories: ["games", "utilities"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/hero-survival.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}