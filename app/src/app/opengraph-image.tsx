import { ImageResponse } from "next/og";

export const alt = "Arche: money authorized for a purpose";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card a shared link shows. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#445941",
          color: "#EBFDE8",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 600 }}>
          <svg width="64" height="64" viewBox="0 0 26 26" fill="none">
            <rect width="26" height="26" rx="8" fill="#EBFDE8" />
            <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#445941" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="13" cy="13" r="1.8" fill="#445941" />
          </svg>
          Arche
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2 }}>Money authorized for a purpose.</div>
          <div style={{ fontSize: 34, opacity: 0.8, lineHeight: 1.3 }}>
            Give an AI agent a budget for one job. The limits are enforced on Stellar.
          </div>
        </div>
        <div style={{ fontSize: 26, opacity: 0.65 }}>Stellar Hacks: Full Orbit · testnet</div>
      </div>
    ),
    size,
  );
}
