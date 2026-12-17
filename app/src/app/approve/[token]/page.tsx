import type { Metadata } from "next";
import ApproveLink from "@/design/approve/approve-link";

export const metadata: Metadata = { title: "Arche approval link", referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ApproveLink id={token} />;
}
