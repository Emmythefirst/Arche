import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const config: NextConfig = {
  // The workspace packages live beside the app, not inside it.
  turbopack: { root: fileURLToPath(new URL("..", import.meta.url)) },
};

export default config;
