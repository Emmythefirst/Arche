import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Dashboard from "@/design/dashboard/dashboard";
import { SCREEN_PATHS, screenAt } from "@/design/dashboard/screens";

export const metadata: Metadata = { title: "Arche app" };
// Only the screens that exist; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.values(SCREEN_PATHS).map((path) => ({ screen: path.split("/").slice(2) }));
}

export default async function Page({ params }: { params: Promise<{ screen?: string[] }> }) {
  const { screen = [] } = await params;
  const which = screenAt(`/app/${screen.join("/")}`);
  if (!which) notFound();
  return <Dashboard screen={which} />;
}
