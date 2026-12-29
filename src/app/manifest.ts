import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Budge-it!",
    short_name: "Budge-it",
    description: "~*~ The RADICAL budget tracker ~*~ 100% Y2K compliant",
    start_url: "/",
    display: "standalone",
    background_color: "#008080",
    theme_color: "#000080",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}