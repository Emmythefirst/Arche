import type { Metadata } from "next";
import Docs from "@/design/docs/docs";
import { deployment } from "@/server/context";
import { publicUrl } from "@/server/oauth";

export const metadata: Metadata = { title: "Arche docs", description: "How to give an AI agent money for one job, and what the limits can and cannot do." };

// The address people connect to and the contract IDs belong to wherever this is running.
export const dynamic = "force-dynamic";

export default function Page() {
  return <Docs address={publicUrl()} deployment={deployment()} />;
}
