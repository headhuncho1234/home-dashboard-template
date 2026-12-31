import type { MetadataRoute } from "next";
import { config, themeColor } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dashboard",
    short_name: "Dashboard",
    start_url: "/",
    display: "standalone",
    background_color: themeColor[config.theme],
    theme_color: themeColor[config.theme],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
