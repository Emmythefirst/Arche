/** Contract error codes in words, for the person reading a blocked payment. */
const REASONS: Record<number, string> = {
  // The token contract.
  10: "the account does not hold enough USDC",
  13: "that address cannot receive USDC yet (it has not set up USDC)",
  // Smart account.
  3000: "the mandate has been ended",
  3002: "the mandate has expired or does not cover this call",
  3016: "this key is not a signer of the mandate",
  // The owner's switches.
  5001: "all agents are paused",
  5002: "this agent is frozen",
  // Policies.
  3221: "it would take the mandate over its budget",
  4005: "it is above the mandate's per-payment maximum",
  4105: "the recipient is not on the mandate's list",
  4205: "it is not the approved recipient and amount",
  4206: "the approval has already been used",
};

export function describeRefusal(code: number | undefined): string {
  return (code !== undefined && REASONS[code]) || "the contracts refused it";
}
