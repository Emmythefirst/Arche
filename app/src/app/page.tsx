import type { Metadata } from "next";
import Landing from "@/design/landing";

export const metadata: Metadata = { title: "Arche landing page" };

export default function Page() {
  return <Landing />;
}
