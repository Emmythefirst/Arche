import { NewMandateForm } from "@/components/new-mandate-form";
import { addressFromEnv, registry } from "@/server/context";

export default function NewMandate() {
  return (
    <>
      <h1>New mandate</h1>
      <NewMandateForm merchants={[...registry().values()]} agent={addressFromEnv("AGENT_SECRET") ?? ""} />
    </>
  );
}
