/** Freighter, and the loop that signs one owner action. Browser only. */
import { getNetwork, isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";

const TESTNET = "Test SDF Network ; September 2015";
const REMEMBERED = "arche.useWallet";

export const walletRemembered = () => localStorage.getItem(REMEMBERED) !== null;
export const forgetWallet = () => localStorage.removeItem(REMEMBERED);

export async function connectWallet(): Promise<string> {
  if (!(await isConnected()).isConnected) throw new Error("Freighter is not installed in this browser");
  const access = await requestAccess();
  if (access.error) throw new Error("Freighter did not share an address");
  const { network } = await getNetwork();
  if (network !== "TESTNET") throw new Error("Switch Freighter to Testnet, then connect again");
  localStorage.setItem(REMEMBERED, "1");
  return access.address;
}

interface Reply {
  done?: boolean;
  id?: string;
  xdr?: string;
  error?: string;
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
export async function ownerAction(type: string, params: Record<string, unknown>, signer: string | null): Promise<void> {
  let reply = await post({ type, params, signer });
  while (!reply.done) {
    const signed = await signTransaction(reply.xdr!, { networkPassphrase: TESTNET, address: signer! });
    if (signed.error) {
      await post({ id: reply.id, signedXdr: null });
      throw new Error("You did not approve it, so nothing changed");
    }
    reply = await post({ id: reply.id, signedXdr: signed.signedTxXdr });
  }
}
