// Runs the browser tests: each in a real Chromium, against the built app on testnet, with a fresh server
// and an empty data folder of its own (so one test's sign-ups never count against the next, and none
// reach your real database).
//
//   pnpm e2e                      every suite
//   pnpm e2e passkey-ui money-ui  just these
//
// Needs: `pnpm setup:testnet && pnpm deploy:testnet`, `pnpm app:build`, and `pnpm e2e:install` once.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { B, exe, root, startApp } from "./lib.mjs";

/**
 * Settings each suite needs. A daily budget of 1 means no test money is given out, and a gift of 2 draws the
 * sponsor down less than the default 5: both spare it. Suites that check an amount or spend a lot keep 5.
 */
const LITTLE = { server: { ARCHE_FAUCET_USDC: "2" } };
const NONE = { server: { ARCHE_FAUCET_DAILY: "1" } };
const SUITES = {
  "passkey-ui": LITTLE,
  "onboarding-ui": {},
  "assistants-ui": LITTLE,
  "money-ui": {},
  "wallet-backup": LITTLE,
  "delete-ui": LITTLE,
  "demo-agent-ui": {},
  "budget-ui": { server: { ARCHE_FAUCET_DAILY: "5" } },
  "two-assistants": LITTLE,
  "drafts-ui": NONE,
  "draft-edit-ui": NONE,
  // Starts and restarts its own server.
  "signin-ui": { ownServer: true },
};

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !(name in SUITES));
if (unknown.length) {
  console.error(`Unknown suite: ${unknown.join(", ")}. Choose from: ${Object.keys(SUITES).join(", ")}`);
  process.exit(2);
}
if (exe && !existsSync(exe)) {
  console.error(`E2E_CHROME points at ${exe}, which does not exist.`);
  process.exit(2);
}
if (!existsSync(join(root, "app", ".next", "BUILD_ID"))) {
  console.error("The app is not built. Run `pnpm app:build` first.");
  process.exit(2);
}

const results = [];
for (const name of wanted.length ? wanted : Object.keys(SUITES)) {
  const suite = SUITES[name];
  const data = mkdtempSync(join(tmpdir(), "arche-e2e-data-"));
  process.env.ARCHE_DATA_DIR = data;
  console.log(`\n=== ${name}`);
  const started = Date.now();
  let server;
  try {
    if (!suite.ownServer) server = await startApp(suite.server);
    const code = await new Promise((resolve) => {
      const child = spawn(process.execPath, [fileURLToPath(new URL(`./${name}.mjs`, import.meta.url))], { stdio: "inherit", env: process.env });
      const limit = setTimeout(() => child.kill("SIGKILL"), 15 * 60_000);
      child.on("exit", (status) => (clearTimeout(limit), resolve(status ?? 1)));
    });
    results.push({ name, passed: code === 0, seconds: Math.round((Date.now() - started) / 1000) });
  } catch (error) {
    console.error(error.message);
    results.push({ name, passed: false, seconds: Math.round((Date.now() - started) / 1000) });
  } finally {
    await server?.stop();
    rmSync(data, { recursive: true, force: true });
  }
}

console.log("\n" + results.map((r) => `${r.passed ? "PASS" : "FAIL"}  ${r.name}  (${r.seconds}s)`).join("\n"));
process.exit(results.every((r) => r.passed) ? 0 : 1);
