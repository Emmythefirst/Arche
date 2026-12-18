"use client";

import Notice, { bodyStyle } from "@/design/notice/notice";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Notice title="Something went wrong">
      <p style={bodyStyle}>
        Arche could not show this page. Your account and the limits on it, which live on Stellar, are not affected.
      </p>
      {error.digest && (
        <p className="mono" style={{ ...bodyStyle, fontSize: "13px" }}>
          Reference {error.digest}
        </p>
      )}
      <div style={{ marginTop: "auto", paddingTop: "28px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <button type="button" className="btn btn-p" onClick={reset}>
          Try again
        </button>
        <a className="btn btn-g" href="/app">
          Back to Arche
        </a>
      </div>
    </Notice>
  );
}
