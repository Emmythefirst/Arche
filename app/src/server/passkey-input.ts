import "server-only";
import { PasskeyError } from "@arche/backend/passkey/verify";

/** Bytes from the base64url text a browser sends. */
export function bytes(value: unknown): Uint8Array {
  if (typeof value !== "string" || value.length > 8_000) throw new PasskeyError("The browser's answer was not complete");
  return new Uint8Array(Buffer.from(value, "base64url"));
}

/** The challenge a browser's answer says it is for. */
export function challengeOf(clientDataJSON: Uint8Array): string {
  try {
    const { challenge } = JSON.parse(Buffer.from(clientDataJSON).toString("utf8")) as { challenge?: unknown };
    if (typeof challenge === "string") return challenge;
  } catch {
    // Reported below.
  }
  throw new PasskeyError("The browser's answer could not be read");
}
