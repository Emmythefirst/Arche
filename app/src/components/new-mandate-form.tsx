"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { listNames, shortAddress } from "@/lib/format";
import { useAction } from "./use-action";

const DURATIONS = [
  { ledgers: 720, label: "1 hour" },
  { ledgers: 17_280, label: "1 day" },
  { ledgers: 120_960, label: "7 days" },
];

interface Merchant {
  address: string;
  name: string;
  trust: string;
}

export function NewMandateForm({ merchants, agent: known }: { merchants: Merchant[]; agent: string }) {
  const router = useRouter();
  const { run, busy, problem } = useAction();
  const [task, setTask] = useState("");
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("5");
  const [maxPayment, setMaxPayment] = useState("1");
  const [durationLedgers, setDuration] = useState(17_280);
  const [chosen, setChosen] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [agent, setAgent] = useState(known);

  const recipients = [...chosen, ...(other.trim() ? [other.trim()] : [])];
  const names = recipients.map((address) => merchants.find((m) => m.address === address)?.name ?? shortAddress(address));
  const toggle = (address: string) =>
    setChosen((now) => (now.includes(address) ? now.filter((a) => a !== address) : [...now, address]));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const params = { task, name, budget, maxPayment, durationLedgers, recipients, agent };
    if (await run("create-mandate", params)) router.push("/mandates");
  }

  const length = DURATIONS.find((d) => d.ledgers === durationLedgers)!.label;

  return (
    <form onSubmit={submit}>
      <p className="authority preview" aria-live="polite">
        Your agent may spend up to <b>{budget || "…"} USDC</b> on <b>{task.trim() || "a task"}</b>, at most{" "}
        <b>{maxPayment || "…"} USDC</b> at a time, paying only <b>{listNames(names)}</b>, for <b>{length}</b>.
      </p>

      <label>
        What is it for?
        <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="Research 20 DePIN projects" required />
      </label>
      <label>
        Short name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="depin-research" maxLength={20} required />
      </label>
      <div className="pair">
        <label>
          Budget, USDC
          <input value={budget} onChange={(e) => setBudget(e.target.value)} inputMode="decimal" required />
        </label>
        <label>
          Most per payment
          <input value={maxPayment} onChange={(e) => setMaxPayment(e.target.value)} inputMode="decimal" required />
        </label>
      </div>
      <fieldset>
        <legend>How long</legend>
        <div className="choices">
          {DURATIONS.map((option) => (
            <label key={option.ledgers} className="choice">
              <input
                type="radio"
                name="duration"
                checked={durationLedgers === option.ledgers}
                onChange={() => setDuration(option.ledgers)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Who may it pay?</legend>
        {merchants.map((merchant) => (
          <label key={merchant.address} className="choice">
            <input type="checkbox" checked={chosen.includes(merchant.address)} onChange={() => toggle(merchant.address)} />
            {merchant.name} <span className="quiet">{merchant.trust}</span>
          </label>
        ))}
        <label>
          Another address (optional)
          <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="G…" />
        </label>
      </fieldset>
      <label>
        Agent’s public key
        <input value={agent} onChange={(e) => setAgent(e.target.value)} placeholder="G…" required />
      </label>

      <button className="button primary" disabled={busy !== ""}>
        {busy || "Create mandate"}
      </button>
      <p className="quiet">Your wallet asks twice: once to add the mandate, once to pay its storage on testnet.</p>
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
