import type { Viewport } from "next";

export const viewport: Viewport = { themeColor: "#445941" };

// Each screen brings the design's own styles, so the layout adds none.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
