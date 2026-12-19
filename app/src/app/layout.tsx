import type { Viewport } from "next";

export const viewport: Viewport = { themeColor: "#445941", viewportFit: "cover" };

// Each screen brings the design's own styles, so the layout adds none.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions such as Grammarly add attributes to the body before React loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
