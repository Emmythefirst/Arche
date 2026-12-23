import type { Metadata } from "next";
import ApproveLink from "@/design/approve/approve-link";

export const metadata: Metadata = { title: "Approval link" };

export default function Page() {
  return <ApproveLink />;
}
