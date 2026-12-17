"use client";

import { signTransaction } from "@stellar/freighter-api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSigner } from "./signer";

const TESTNET = "Test SDF Network ; September 2015";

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

/** Runs one owner action, asking the wallet to sign each step it needs. */
export function useAction() {
  const { address } = useSigner();
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");

  async function run(type: string, params: Record<string, unknown>): Promise<boolean> {
    setProblem("");
    if (!address) {
      setProblem("Connect your wallet first");
      return false;
    }
    try {
      setBusy("Preparing…");
      let reply = await post({ type, params, signer: address });
      while (!reply.done) {
        setBusy("Approve in your wallet…");
        const signed = await signTransaction(reply.xdr!, { networkPassphrase: TESTNET, address });
        if (signed.error) throw new Error("You did not approve it, so nothing changed");
        setBusy("Sending to testnet…");
        reply = await post({ id: reply.id, signedXdr: signed.signedTxXdr });
      }
      router.refresh();
      return true;
    } catch (error) {
      setProblem((error as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  }

  return { run, busy, problem };
}
