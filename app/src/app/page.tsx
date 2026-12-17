import Link from "next/link";
import { usdcHeld } from "@arche/core";
import { readOverview } from "@arche/backend/overview";
import { buildReceipts } from "@arche/backend/receipts";
import { ActionButton } from "@/components/action-button";
import { Mandate } from "@/components/mandate";
import { ReceiptRow } from "@/components/receipt-row";
import { shortAddress, usdc } from "@/lib/format";
import { deployment, refreshPayments, registry, store } from "@/server/context";

export default async function Home() {
  const current = deployment();
  if (!current) return null;
  const account = current.contracts.account.id;

  await refreshPayments(current);
  const [overview, held] = await Promise.all([
    readOverview(current, store()),
    usdcHeld(current, account, current.contracts.account.owner),
  ]);
  const merchants = registry();
  const dayAgo = Date.now() - 86_400_000;
  const spentToday = store()
    .payments(account)
    .reduce((total, payment) => (Date.parse(payment.at) > dayAgo ? total + payment.amount : total), 0n);
  const refused = buildReceipts(store(), merchants, account)
    .filter((receipt) => receipt.status === "blocked")
    .slice(-3)
    .reverse();
  const active = overview.mandates.filter((view) => view.status === "active");

  return (
    <>
      <section className={overview.paused ? "stop-bar paused" : "stop-bar"}>
        {overview.paused ? (
          <>
            <h1>All spending is stopped</h1>
            <p>No agent can pay until you resume. Mandates are kept as they were.</p>
            <ActionButton label="Resume spending" tone="primary" type="pause" params={{ paused: false }} />
          </>
        ) : (
          <ActionButton
            label="Stop all spending"
            tone="stop"
            type="pause"
            params={{ paused: true }}
            confirm="Stop every agent now? Mandates are kept and can be resumed."
          />
        )}
      </section>

      <dl className="totals">
        <div>
          <dt>Account holds</dt>
          <dd>{usdc(held)} USDC</dd>
        </div>
        <div>
          <dt>Spent in the last 24 hours</dt>
          <dd>{usdc(spentToday)} USDC</dd>
        </div>
      </dl>

      {overview.unrecorded > 0 && (
        <p className="notice">
          This account also has {overview.unrecorded} rule{overview.unrecorded === 1 ? "" : "s"} that{" "}
          {overview.unrecorded === 1 ? "was" : "were"} not created here, so {overview.unrecorded === 1 ? "it is" : "they are"} not
          listed. Stop all spending covers {overview.unrecorded === 1 ? "it" : "them"} too.
        </p>
      )}

      <section>
        <div className="row">
          <h2>Active mandates</h2>
          <Link className="button primary" href="/mandates/new">
            New mandate
          </Link>
        </div>
        {active.length === 0 ? (
          <p className="empty">No agent can spend right now. Create a mandate to let one.</p>
        ) : (
          active.map((view) => <Mandate key={view.rule.ruleId} view={view} registry={merchants} />)
        )}
      </section>

      {overview.agents.length > 0 && (
        <section>
          <h2>Agents</h2>
          <ul className="list">
            {overview.agents.map((agent) => {
              const mandates = active.filter((view) => view.rule.terms?.agent === agent.address).length;
              return (
                <li key={agent.address} className="row">
                  <span>
                    Agent {shortAddress(agent.address)}
                    <span className="quiet">
                      {" "}
                      {agent.frozen ? "frozen" : `${mandates} active mandate${mandates === 1 ? "" : "s"}`}
                    </span>
                  </span>
                  <ActionButton
                    label={agent.frozen ? "Unfreeze agent" : "Freeze agent"}
                    tone={agent.frozen ? "primary" : "stop"}
                    type="freeze"
                    params={{ agent: agent.address, frozen: !agent.frozen }}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <div className="row">
          <h2>Recently refused</h2>
          <Link href="/activity?show=blocked">All refusals</Link>
        </div>
        {refused.length === 0 ? (
          <p className="empty">Nothing has been refused.</p>
        ) : (
          <ul className="list">
            {refused.map((receipt, index) => (
              <ReceiptRow key={index} receipt={receipt} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
