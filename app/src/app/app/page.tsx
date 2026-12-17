import type { Metadata } from "next";
import Dashboard from "@/design/dashboard/dashboard";

export const metadata: Metadata = { title: "Arche app" };

export default function Page() {
  return <Dashboard />;
}
