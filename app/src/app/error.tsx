"use client";

export default function Problem({ reset }: { reset: () => void }) {
  return (
    <section>
      <h1>Could not reach testnet</h1>
      <p>The public test servers did not answer. Your mandates are unaffected: the contracts still enforce them.</p>
      <button className="button primary" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
