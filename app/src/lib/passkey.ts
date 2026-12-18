/**
 * Passkeys in the browser: making one, signing in with one, and approving an
 * owner action with one. Browser only. The device does the work (a fingerprint,
 * a face or the device PIN); this file only asks for it and passes the answer on.
 */

const encode = (data: ArrayBuffer | Uint8Array): string => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};

const decode = (text: string): Uint8Array<ArrayBuffer> => {
  const padded = text.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
};

export const passkeysSupported = (): boolean =>
  typeof window !== "undefined" && "PublicKeyCredential" in window && !!navigator.credentials;

async function post<T>(step: string, body: unknown = {}): Promise<T> {
  const response = await fetch(`/api/passkey/${step}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const reply = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(reply.error ?? "Something went wrong");
  return reply;
}

/** What went wrong at the device, in words for the person. */
function understood(error: unknown): Error {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return new Error("The passkey step was cancelled or timed out");
    if (error.name === "InvalidStateError") return new Error("This device already has an Arche passkey");
    if (error.name === "NotSupportedError") return new Error("This device or browser cannot make passkeys");
    if (error.name === "SecurityError") return new Error("Passkeys do not work on this address");
  }
  return error instanceof Error ? error : new Error("The passkey step failed");
}

/** What a device returns when it makes a passkey, in the form the server checks. */
interface Registration {
  credentialId: string;
  spki: string;
  authenticatorData: string;
  clientDataJSON: string;
}

/** Has the device make a passkey for this website. `exclude` are passkeys it must not duplicate. */
async function makePasskey(options: { challenge: string; rpId: string; userId: string }, exclude: string[] = []): Promise<Registration> {
  if (!passkeysSupported()) throw new Error("This browser cannot make passkeys");
  let credential: Credential | null;
  try {
    credential = await navigator.credentials.create({
      publicKey: {
        challenge: decode(options.challenge),
        rp: { id: options.rpId, name: "Arche" },
        user: { id: decode(options.userId), name: "Arche account", displayName: "Arche account" },
        // ES256, the P-256 curve the chain checks.
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        excludeCredentials: exclude.map((id) => ({ type: "public-key" as const, id: decode(id) })),
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
        attestation: "none",
        timeout: 120_000,
      },
    });
  } catch (error) {
    throw understood(error);
  }
  if (!(credential instanceof PublicKeyCredential)) throw new Error("The device did not make a passkey");
  const response = credential.response as AuthenticatorAttestationResponse;
  const key = response.getPublicKey();
  if (!key) throw new Error("This device did not share the passkey's public key");
  return {
    credentialId: encode(credential.rawId),
    spki: encode(key),
    authenticatorData: encode(response.getAuthenticatorData()),
    clientDataJSON: encode(response.clientDataJSON),
  };
}

/** Makes a passkey and an account for it. Signs the person in. */
export async function createAccountWithPasskey(): Promise<{ account: string; funded?: boolean }> {
  const options = await post<{ challenge: string; rpId: string; userId: string }>("register-options");
  return post("register", await makePasskey(options));
}

/**
 * Makes another passkey for the account the person is signed in to: on this
 * device, a phone or a security key, whichever the browser offers. Passkeys the
 * account already has are not offered again. Returns what the server needs to
 * add it; adding it is an owner action the existing passkey approves.
 */
export async function makeBackupPasskey(): Promise<Registration> {
  const options = await post<{ challenge: string; rpId: string; userId: string; exclude: string[] }>("backup-options");
  return makePasskey(options, options.exclude);
}

/** Signs in with whichever Arche passkey the person chooses. */
export async function signInWithPasskey(): Promise<{ account: string }> {
  if (!passkeysSupported()) throw new Error("This browser cannot use passkeys");
  const options = await post<{ challenge: string; rpId: string }>("login-options");
  let credential: Credential | null;
  try {
    credential = await navigator.credentials.get({
      publicKey: { challenge: decode(options.challenge), rpId: options.rpId, userVerification: "required", timeout: 120_000 },
    });
  } catch (error) {
    throw understood(error);
  }
  if (!(credential instanceof PublicKeyCredential)) throw new Error("No passkey was chosen");
  const response = credential.response as AuthenticatorAssertionResponse;
  return post("login", {
    credentialId: encode(credential.rawId),
    authenticatorData: encode(response.authenticatorData),
    clientDataJSON: encode(response.clientDataJSON),
    signature: encode(response.signature),
  });
}

export interface PasskeyAnswer {
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
}

/** Has the person touch their passkey to approve `digest`: what the account asks the owner to sign. */
export async function approveWithPasskey(digest: string, credentialId: string, rpId: string): Promise<PasskeyAnswer> {
  let credential: Credential | null;
  try {
    credential = await navigator.credentials.get({
      publicKey: {
        challenge: decode(digest),
        rpId,
        allowCredentials: [{ type: "public-key", id: decode(credentialId) }],
        userVerification: "required",
        timeout: 120_000,
      },
    });
  } catch (error) {
    throw understood(error);
  }
  if (!(credential instanceof PublicKeyCredential)) throw new Error("The passkey did not answer");
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    authenticatorData: encode(response.authenticatorData),
    clientDataJSON: encode(response.clientDataJSON),
    signature: encode(response.signature),
  };
}
