import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arche",
    short_name: "Arche",
    description: "Spending mandates for AI agents on Stellar testnet.",
    start_url: "/app",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#445941",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
