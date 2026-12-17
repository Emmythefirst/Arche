import type { Metadata } from "next";
import ApproveLink from "@/design/approve/approve-link";

export const metadata: Metadata = { title: "Arche approval link" };

export default function Page() {
  return <ApproveLink />;
}
