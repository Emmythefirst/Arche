import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arche",
    short_name: "Arche",
    description: "Spending mandates for AI agents on Stellar testnet.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f9",
    theme_color: "#16213a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
