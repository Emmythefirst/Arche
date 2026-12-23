import type { Metadata } from "next";
import Connect from "@/design/connect/connect";

export const metadata: Metadata = { title: "Connect an assistant", referrer: "no-referrer" };

export default function Page() {
  return <Connect />;
}
