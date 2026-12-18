/** A software passkey for tests: answers as a phone or laptop would. Not used outside tests. */
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { publicKeyFromSpki } from "@arche/core";

export function softwareDevice(rpId = "arche.example", origin = `https://${rpId}`) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const spki = new Uint8Array(publicKey.export({ type: "spki", format: "der" }));
  const credentialId = createHash("sha256").update(spki).digest();
  const sha = (data: Uint8Array) => createHash("sha256").update(data).digest();

  const header = (flags: number, tail: Buffer = Buffer.alloc(0)) =>
    Buffer.concat([sha(Buffer.from(rpId)), Buffer.from([flags]), Buffer.from([0, 0, 0, 1]), tail]);

  return {
    spki,
    point: publicKeyFromSpki(spki),
    credentialId,
    /** The answer to a sign-in challenge (base64url). */
    assert(challenge: string, { flags = 0x05, type = "webauthn.get", at = origin } = {}) {
      const clientDataJSON = Buffer.from(JSON.stringify({ type, challenge, origin: at, crossOrigin: false }));
      const authenticatorData = header(flags);
      return {
        authenticatorData,
        clientDataJSON,
        signature: new Uint8Array(sign("sha256", Buffer.concat([authenticatorData, sha(clientDataJSON)]), { key: privateKey, dsaEncoding: "der" })),
      };
    },
    /** The answer to a registration challenge. */
    register(challenge: string, { flags = 0x45, type = "webauthn.create", at = origin, id = credentialId } = {}) {
      const clientDataJSON = Buffer.from(JSON.stringify({ type, challenge, origin: at, crossOrigin: false }));
      const idLength = Buffer.from([(id.length >> 8) & 0xff, id.length & 0xff]);
      const authenticatorData = header(flags, Buffer.concat([Buffer.alloc(16), idLength, Buffer.from(id), Buffer.from([0xa5])]));
      return { credentialId: id, spki, authenticatorData, clientDataJSON };
    },
  };
}
