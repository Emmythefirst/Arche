"use client";

/** A plain page for when something is wrong, in the approval link's style. */
import type { ReactNode } from "react";
import { css } from "../approve/styles";

export default function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Geist+Mono:wght@400;500&display=swap"
        precedence="default"
      />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main
        style={{
          width: "420px",
          maxWidth: "100%",
          minHeight: "100vh",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          padding: "20px 24px 28px",
        }}
      >
        <p
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            height: "36px",
            font: "500 18px/22px Inter,sans-serif",
            letterSpacing: "-.03em",
            color: "var(--ink2)",
          }}
        >
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <rect width="26" height="26" rx="8" fill="#445941" />
            <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.200" strokeLinecap="round" />
            <circle cx="13" cy="13" r="1.800" fill="#EBFDE8" />
          </svg>
          arche
        </p>
        <h1
          style={{
            marginTop: "56px",
            fontSize: "30px",
            lineHeight: "34px",
            fontWeight: "500",
            letterSpacing: "-.03em",
            color: "var(--ink2)",
          }}
        >
          {title}
        </h1>
        {children}
      </main>
    </>
  );
}

export const bodyStyle = { marginTop: "10px", fontSize: "16px", lineHeight: "24px", color: "var(--sub)" } as const;
