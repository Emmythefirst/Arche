import Link from "next/link";
import { buildReceipts } from "@arche/backend/receipts";
import { ReceiptRow } from "@/components/receipt-row";
import { deployment, refreshPayments, registry, store } from "@/server/context";

const SHOW = [
  { key: "all", label: "Everything" },
  { key: "paid", label: "Paid" },
  { key: "blocked", label: "Blocked" },
];

export default async function Activity({ searchParams }: { searchParams: Promise<{ show?: string; mandate?: string }> }) {
  const current = deployment();
  if (!current) return null;
  const { show = "all", mandate } = await searchParams;

  await refreshPayments(current);
  const all = buildReceipts(store(), registry(), current.contracts.account.id).reverse();
  const names = new Map(all.flatMap((r) => (r.mandate.ruleId && r.mandate.name ? [[r.mandate.ruleId, r.mandate.name]] : [])));
  const shown = all
    .filter((receipt) => show === "all" || receipt.status === show)
    .filter((receipt) => !mandate || receipt.mandate.ruleId === Number(mandate))
    .slice(0, 100);
  const href = (next: { show?: string; mandate?: string }) => {
    const query = new URLSearchParams({ show, ...(mandate ? { mandate } : {}), ...next });
    if (next.mandate === "") query.delete("mandate");
    return `/activity?${query}`;
  };

  return (
    <>
      <h1>Activity</h1>
      <nav className="filters" aria-label="Show">
        {SHOW.map((option) => (
          <Link key={option.key} href={href({ show: option.key })} aria-current={show === option.key}>
            {option.label}
          </Link>
        ))}
      </nav>
      {names.size > 0 && (
        <nav className="filters" aria-label="Mandate">
          <Link href={href({ mandate: "" })} aria-current={!mandate}>
            All mandates
          </Link>
          {[...names].map(([ruleId, name]) => (
            <Link key={ruleId} href={href({ mandate: String(ruleId) })} aria-current={mandate === String(ruleId)}>
              {name}
            </Link>
          ))}
        </nav>
      )}
      {shown.length === 0 ? (
        <p className="empty">Nothing here yet. Payments and refusals appear as agents act.</p>
      ) : (
        <ul className="list">
          {shown.map((receipt, index) => (
            <ReceiptRow key={index} receipt={receipt} />
          ))}
        </ul>
      )}
    </>
  );
}
