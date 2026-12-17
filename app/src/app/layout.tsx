import "@fontsource-variable/atkinson-hyperlegible-next/index.css";
import "@fontsource-variable/source-serif-4/index.css";
import "./globals.css";

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SignerProvider } from "@/components/signer";
import { demoModeAvailable, deployment } from "@/server/context";

export const metadata: Metadata = {
  title: "Arche",
  description: "Money authorized for a purpose: spending mandates for AI agents on Stellar.",
};
export const viewport: Viewport = { themeColor: "#16213a" };
export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  const current = deployment();

  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="brand">
            Arche
          </Link>
          <nav aria-label="Main">
            <Link href="/">Home</Link>
            <Link href="/mandates">Mandates</Link>
            <Link href="/activity">Activity</Link>
          </nav>
        </header>
        <main>
          {current ? (
            <SignerProvider owner={current.contracts.account.owner} demo={demoModeAvailable(current)}>
              {children}
            </SignerProvider>
          ) : (
            <section>
              <h1>No account yet</h1>
              <p>
                Run <code>pnpm setup:testnet</code> and <code>pnpm deploy:testnet</code>, then reload.
              </p>
            </section>
          )}
        </main>
        <p className="footnote">Stellar testnet. Test funds with no value.</p>
      </body>
    </html>
  );
}
