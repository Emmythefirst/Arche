import Link from "next/link";
import { readOverview } from "@arche/backend/overview";
import { Mandate } from "@/components/mandate";
import { deployment, refreshPayments, registry, store } from "@/server/context";

export default async function Mandates() {
  const current = deployment();
  if (!current) return null;

  await refreshPayments(current);
  const { mandates } = await readOverview(current, store());
  const merchants = registry();
  const nameOf = (ruleId: number | null) => mandates.find((view) => view.rule.ruleId === ruleId)?.rule.name;
  const active = mandates.filter((view) => view.status === "active");
  const past = mandates.filter((view) => view.status !== "active");
  const show = (view: (typeof mandates)[number]) => (
    <Mandate key={view.rule.ruleId} view={view} registry={merchants} parent={nameOf(view.rule.parentRuleId)} />
  );

  return (
    <>
      <div className="row">
        <h1>Mandates</h1>
        <Link className="button primary" href="/mandates/new">
          New mandate
        </Link>
      </div>
      {mandates.length === 0 && <p className="empty">No mandates yet. Create one to let an agent spend.</p>}
      {active.map(show)}
      {past.length > 0 && (
        <section>
          <h2>Past</h2>
          {past.map(show)}
        </section>
      )}
    </>
  );
}
