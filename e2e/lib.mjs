// Shared by the browser tests: where the app is, how to start it, and the browser.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

export { chromium };

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Where the app under test is reached. */
export const B = process.env.ARCHE_E2E_URL || "http://localhost:3300";
/** Screenshots go here. */
export const S = process.env.E2E_OUT || join(tmpdir(), "arche-e2e");
mkdirSync(S, { recursive: true });
/** The browser: Playwright's own headless Chromium (`pnpm e2e:install`), unless E2E_CHROME names another. */
export const exe = process.env.E2E_CHROME || undefined;
/** The testnet keys in .env, for the tests that fund or read an account themselves. */
export const env = Object.fromEntries(
  readFileSync(join(root, ".env"), "utf8")
    .split("\n")
    .filter((line) => line.includes("="))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
);
/** The records the app under test keeps: the runner points it at a folder of its own, per suite. */
export const dataDir = () => process.env.ARCHE_DATA_DIR || join(root, "data");
/** A QR-code reader, loaded into the page. */
export const jsQR = createRequire(import.meta.url).resolve("jsqr/dist/jsQR.js");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts the built app (`pnpm app:build` first) for the address in B. Passkey accounts need demo mode
 * off and the public address to be the one the browser uses. `extra` adds or overrides settings.
 */
export async function startApp(extra = {}) {
  const port = new URL(B).port || "80";
  const child = spawn("node_modules/.bin/next", ["start", "--hostname", "127.0.0.1", "--port", port], {
    cwd: join(root, "app"),
    // The browser's own libraries (LD_LIBRARY_PATH) are of no use to the server.
    env: { ...process.env, LD_LIBRARY_PATH: "", ARCHE_DEMO_MODE: "0", ARCHE_PUBLIC_URL: B, ARCHE_DATA_DIR: dataDir(), ...extra },
    stdio: "ignore",
  });
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    if (await fetch(B + "/icon.svg").then((reply) => reply.ok).catch(() => false)) {
      return {
        stop: async () => {
          if (child.exitCode !== null) return;
          child.kill("SIGTERM");
          await new Promise((resolve) => child.once("exit", resolve));
        },
      };
    }
  }
  child.kill("SIGTERM");
  throw new Error("the app did not start");
}
