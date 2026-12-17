"use client";

import { getNetwork, isConnected, requestAccess } from "@stellar/freighter-api";
import { createContext, useContext, useEffect, useState } from "react";
import { shortAddress } from "@/lib/format";

/** Who signs: the server in demo mode, or the owner's wallet. */
interface Signer {
  address: string | "demo" | null;
  owner: string;
}

const SignerContext = createContext<Signer>({ address: null, owner: "" });
export const useSigner = () => useContext(SignerContext);

const REMEMBERED = "arche.useWallet";

async function connectWallet(): Promise<string> {
  if (!(await isConnected()).isConnected) throw new Error("Freighter is not installed in this browser");
  const access = await requestAccess();
  if (access.error) throw new Error("Freighter did not share an address");
  const { network } = await getNetwork();
  if (network !== "TESTNET") throw new Error("Switch Freighter to Testnet, then connect again");
  return access.address;
}

export function SignerProvider({ owner, demo, children }: { owner: string; demo: boolean; children: React.ReactNode }) {
  const [wallet, setWallet] = useState<string | null>(null);
  const [problem, setProblem] = useState("");

  const connect = async () => {
    setProblem("");
    try {
      setWallet(await connectWallet());
      localStorage.setItem(REMEMBERED, "1");
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  const disconnect = () => {
    setWallet(null);
    localStorage.removeItem(REMEMBERED);
  };

  useEffect(() => {
    if (localStorage.getItem(REMEMBERED)) void connect();
  }, []);

  const address = wallet ?? (demo ? "demo" : null);
  const stranger = wallet !== null && wallet !== owner;

  return (
    <SignerContext.Provider value={{ address, owner }}>
      <div className="signer">
        {wallet ? (
          <>
            <span>Signing with wallet {shortAddress(wallet)}</span>
            <button className="link" onClick={disconnect}>
              Disconnect
            </button>
          </>
        ) : (
          <>
            <span>{demo ? "Demo mode: this server signs for you with a testnet key" : "No wallet connected"}</span>
            <button className="link" onClick={connect}>
              Connect Freighter
            </button>
          </>
        )}
      </div>
      {stranger && (
        <p className="problem" role="alert">
          This wallet does not own the account. Switch to {shortAddress(owner)} in Freighter to make changes.
        </p>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {children}
    </SignerContext.Provider>
  );
}
