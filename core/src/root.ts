import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * A path inside the repo, found from where the process was started. Not from
 * this file's own location, which the app's bundler moves.
 */
export function fromRoot(...parts: string[]): string {
  let directory = /*turbopackIgnore: true*/ process.cwd();
  while (!existsSync(join(directory, "pnpm-workspace.yaml"))) {
    const parent = dirname(directory);
    if (parent === directory) throw new Error("Run this from inside the Arche repository");
    directory = parent;
  }
  // Read at run time from the repo, so the bundler must not try to trace it.
  return join(/*turbopackIgnore: true*/ directory, ...parts);
}
