import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const config: NextConfig = {
  // The workspace packages live beside the app, not inside it.
  turbopack: { root: fileURLToPath(new URL("..", import.meta.url)) },
  // No other page may frame ours and have the owner click through it unseen.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Pages that carry a secret in their address (approval links) set their own, stricter, policy.
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default config;
