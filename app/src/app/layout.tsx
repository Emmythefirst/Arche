import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { publicUrlFrom } from "@arche/backend/owner-auth";

export const viewport: Viewport = { themeColor: "#445941", viewportFit: "cover" };

const DESCRIPTION =
  "Give an AI agent a budget for one job. Arche lets you authorize an agent to spend for a specific task, with limits enforced on Stellar, and see every payment and refusal in plain words.";

/**
 * Titles and the preview a shared link shows. The preview's address is the app's public
 * one; on a machine with none set, it is the address this request came to.
 */
export async function generateMetadata(): Promise<Metadata> {
  let base = publicUrlFrom(process.env);
  if (!process.env.ARCHE_PUBLIC_URL?.trim() && !process.env.RAILWAY_PUBLIC_DOMAIN?.trim()) {
    const incoming = await headers();
    const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
    if (host && /^[a-z0-9.:-]+$/i.test(host)) base = `${incoming.get("x-forwarded-proto") === "https" ? "https" : "http"}://${host}`;
  }
  return {
    metadataBase: new URL(base),
    title: { default: "Arche: money authorized for a purpose", template: "%s · Arche" },
    description: DESCRIPTION,
    applicationName: "Arche",
    openGraph: { type: "website", siteName: "Arche", title: "Arche: money authorized for a purpose", description: DESCRIPTION },
    twitter: { card: "summary_large_image", title: "Arche: money authorized for a purpose", description: DESCRIPTION },
  };
}

// Each screen brings the design's own styles, so the layout adds none.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions such as Grammarly add attributes to the body before React loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
