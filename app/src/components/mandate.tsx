import type { MandateView } from "@arche/backend/overview";
import type { Registry } from "@arche/backend/registry";
import { duration, listNames, shortAddress, usdc } from "@/lib/format";
import { ActionButton } from "./action-button";

const ENDINGS = {
  expired: "Expired",
  used: "Used",
  done: "Done",
  ended: "Ended early",
} as const;

/** A mandate as the written authority it is. */
export function Mandate({ view, registry, parent }: { view: MandateView; registry: Registry; parent?: string }) {
  const { rule, status, spent, secondsLeft } = view;
  const terms = rule.terms;
  if (!terms) return null;

  const budget = BigInt(terms.budget);
  const approval = rule.kind === "approval";
  const names = terms.recipients.map((address) => registry.get(address)?.name ?? shortAddress(address));
  const used = budget > 0n ? Number((spent * 100n) / budget) : 0;
  const title = approval ? `One approved payment${parent ? ` for ${parent}` : ""}` : (rule.task ?? rule.name);

  return (
    <article className={`mandate ${status}`}>
      <header>
        <h3>{title}</h3>
        <span className="when">
          {status !== "active" ? ENDINGS[status] : secondsLeft === null ? "Active" : `${duration(secondsLeft)} left`}
        </span>
      </header>
      <p className="authority">
        {status === "active" ? (approval ? "May pay exactly " : "May spend up to ") : approval ? "Allowed exactly " : "Allowed up to "}
        <b>{usdc(budget)} USDC</b>
        {approval ? ", once, " : `, at most ${usdc(BigInt(terms.maxPayment))} at a time, `}
        to {listNames(names)}.
      </p>
      <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={used} aria-label="Budget spent">
        <span style={{ width: `${Math.min(used, 100)}%` }} />
      </div>
      <p className="figures">
        {approval
          ? status === "used"
            ? "Paid"
            : "Not paid"
          : `${usdc(spent)} spent, ${usdc(budget > spent ? budget - spent : 0n)} ${status === "active" ? "left" : "unspent"}`}
      </p>
      {status === "active" && !approval && (
        <div className="row">
          <ActionButton label="Mark done" type="end-mandate" params={{ ruleId: rule.ruleId, as: "done" }} confirm="The task is finished? The agent can no longer pay under this mandate." />
          <ActionButton label="End early" tone="stop" type="end-mandate" params={{ ruleId: rule.ruleId, as: "ended" }} confirm="The agent can no longer pay under this mandate. This cannot be undone." />
        </div>
      )}
      {status === "active" && approval && (
        <ActionButton label="Withdraw approval" tone="stop" type="end-mandate" params={{ ruleId: rule.ruleId }} />
      )}
    </article>
  );
}
