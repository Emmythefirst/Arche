/** The Stellar wallet extension (Varial, formerly Freighter), and the loop that signs one owner action. Browser only. */
import { getNetwork, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { approveWithPasskey } from "./passkey";

const TESTNET = "Test SDF Network ; September 2015";
const REMEMBERED = "arche.useWallet";

export const walletRemembered = () => localStorage.getItem(REMEMBERED) !== null;
export const forgetWallet = () => localStorage.removeItem(REMEMBERED);

/**
 * Proves to the server that this browser's wallet is the owner's, so that it will
 * accept changes that need no transaction (and an assistant being let in). Asks
 * the wallet to sign only if the browser is not already signed in.
 */
async function signInAsOwner(address: string): Promise<void> {
  const state = (await (await fetch(`/api/session?address=${address}`, { cache: "no-store" })).json()) as {
    signedIn: boolean;
    challenge?: string;
  };
  if (state.signedIn) return;
  const signed = await signTransaction(state.challenge!, { networkPassphrase: TESTNET, address });
  if (signed.error) throw new Error("You did not sign in, so the wallet was not connected");
  const reply = await fetch("/api/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ signedXdr: signed.signedTxXdr, address }),
  });
  // Another wallet than the owner's is not an error here: it can connect, but not change anything.
  if (!reply.ok && reply.status !== 403) throw new Error("Could not sign in");
}

/** The wallet's address, without signing in: for adding it to an account as another owner. */
export async function walletAddress(): Promise<string> {
  if (!(await isConnected()).isConnected) throw new Error("No Stellar wallet found in this browser. Install Varial (formerly Freighter)");
  const access = await requestAccess();
  if (access.error) throw new Error("The wallet did not share an address");
  const { network } = await getNetwork();
  if (network !== "TESTNET") throw new Error("Switch your wallet to Test Net, then try again");
  return access.address;
}

export async function connectWallet(): Promise<string> {
  if (!(await isConnected()).isConnected) throw new Error("No Stellar wallet found in this browser. Install Varial (formerly Freighter)");
  const access = await requestAccess();
  if (access.error) throw new Error("The wallet did not share an address");
  const { network } = await getNetwork();
  if (network !== "TESTNET") throw new Error("Switch your wallet to Test Net, then connect again");
  await signInAsOwner(access.address);
  localStorage.setItem(REMEMBERED, "1");
  return access.address;
}

export async function signOut(): Promise<void> {
  await fetch("/api/session", { method: "DELETE" });
}

export interface Reply {
  done?: boolean;
  id?: string;
  xdr?: string;
  error?: string;
  /** An access token the owner asked for. Shown once. */
  token?: string;
  /** The action waits for the person's passkey: what to have it sign, and where. */
  needs?: "passkey";
  digest?: string;
  credentialId?: string;
  rpId?: string;
}

async function post(body: unknown): Promise<Reply> {
  const response = await fetch("/api/actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const reply = (await response.json()) as Reply;
  if (!response.ok) throw new Error(reply.error ?? "Something went wrong");
  return reply;
}

/**
 * Runs one owner action. `signer` is the wallet's address, or "demo" for the
 * server to sign. The wallet is asked once per transaction the action needs.
 */
export async function ownerAction(type: string, params: Record<string, unknown>, signer: string | null): Promise<Reply> {
  let reply = await post({ type, params, signer });
  while (!reply.done) {
    if (reply.needs === "passkey") {
      // The person touches their passkey; the server pays the fee and sends it.
      const assertion = await approveWithPasskey(reply.digest!, reply.credentialId!, reply.rpId!);
      reply = await post({ id: reply.id, assertion });
      continue;
    }
    const signed = await signTransaction(reply.xdr!, { networkPassphrase: TESTNET, address: signer! });
    if (signed.error) {
      await post({ id: reply.id, signedXdr: null });
      throw new Error("You did not approve it, so nothing changed");
    }
    reply = await post({ id: reply.id, signedXdr: signed.signedTxXdr });
  }
  return reply;
}
