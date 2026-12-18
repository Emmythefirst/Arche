# Decisions

Newest last. Each entry: what was decided and why.

## 2026-12-17: toolchain

- Node >=22.18 (runs TypeScript directly, so no build step or loader for scripts), pnpm 11.11.0.
- TypeScript 5.9.x, not 6 or 7: the newest majors are recent and we do not need them.
- Tests use `node:test`, which needs no dependency.
- Stellar CLI 30.1.0, soroban-sdk 30, `wasm32v1-none`, `@stellar/stellar-sdk` 17.x.
- OpenZeppelin `stellar-accounts` 0.8.0 (latest stable). 0.9.0-rc.1 exists and is not used.

## 2026-12-17: repository

- MIT licence, matching the permissive licensing of the libraries we build on.
- `mcp/` is created only when step 8 starts, so there is nothing to remove if Gate 2 fails.

## 2026-12-17: testnet funding

- USDC is bought with Friendbot XLM on the testnet exchange, so setup needs no captcha faucet and anyone can reproduce it.

## 2026-12-17: corrections to the original plan

- OpenZeppelin's context rules docs state there is no upper limit on rules per account (the plan said the docs do not say). Still to be tested. A rule allows at most 5 policies and 15 signers.
- `402md/agentcard` has no licence file, so it is read for reference only and no code is copied from it.

## 2026-12-17: Gate 1 passed, x402 from the smart account

The account pays x402 endpoints under a named context rule. No fallback was needed. Checked on testnet by `pnpm gate1` and `pnpm gate1:x402`; hashes are in `deployments/testnet.json`.

## 2026-12-17: we run our own x402 facilitator

The stock Stellar scheme (`@x402/stellar` 2.34.0), including OpenZeppelin's hosted facilitator, refuses our payments:

1. It accepts no contract event except the token transfer. OpenZeppelin's spending-limit policy emits `spending_limit_enforced` on every payment (`invalid_exact_stellar_payload_event_not_transfer`).
2. Its default fee ceiling is 50,000 stroops. A payment under one policy needs about 222,000. The public x402.org facilitator refused on this.

Sending a payment under the owner rule, which has no policy, succeeded through OpenZeppelin's facilitator, so for that one the event is the only blocker.

`backend/src/facilitator.ts` ignores events emitted by policy contracts it is told to trust (never anything that looks like a transfer), allows a fee up to 1,000,000 stroops, and keeps every other check. It reaches into a private method, so `@x402/stellar` is pinned exactly and the tests fail if the check changes.

**Limitation:** a third-party x402 merchant using a stock facilitator will refuse an Arche account. Our demo merchants use our facilitator.

**Alternative not taken:** a spending-limit policy without the event. It would work with OpenZeppelin's facilitator but forks audited code.

## 2026-12-17: MPP not used

`@stellar/mpp` 0.7.1 charge cannot be paid by a smart account: its server rejects contract authorizers ("cannot be verified off-chain") and its client takes only a keypair. Found by reading the source; not run.

## 2026-12-17: how the contracts differ from the walkthrough

- `soroban-sdk` 28, because `stellar-accounts` 0.8.0 is built against it (the plan said 30).
- Testnet USDC is the token from the start, with a 5 USDC limit, in place of a test token.
- The example's `upgrade` and `batch_add_signer` functions are left out.
- Signing uses the JS SDK's `authorizeEntry` hook (`core/src/smart-account.ts`). `smart-account-kit` was not evaluated.
- Shared Stellar code lives in an added `core/` package.

## 2026-12-17: approval mechanism prototyped after step 3

The parts it needs are proven (the owner adds a rule, its limit and expiry hold, the owner removes it). Restricting a one-off rule to one recipient needs the allowlist policy from step 3, so the prototype follows that.

## 2026-12-17: per-payment max and allowlist are our own policies

OpenZeppelin's audited release (0.8.0) has neither. The 0.9.0 release candidate adds `recipient_guard`, which restricts recipients, and no per-payment cap. We do not use it: it is marked unaudited and not for production, and it emits its own event, which our facilitator does not ignore. Our allowlist follows its checks. Both of ours emit no events.

## 2026-12-17: policies demand every signer of the rule

All policies on a rule must pass: the account calls each one's `enforce`, and any panic fails the authorization and undoes what earlier policies recorded. But on a rule with policies the account requires **no signature at all** and leaves that to the policies. Both of our policies therefore refuse unless every signer of the rule signed, and refuse anything but a `transfer` out of the account.

## 2026-12-17: the account starts with only the owner rule

The walkthrough's default agent rule had only a spending limit. Left on the account it would have let the agent pay anyone, around every mandate. Each agent rule is now added as a mandate. The Gate 1 scripts were replaced by `check:mandates` and `pay:x402`; their hashes are in git history.

## 2026-12-17: a mandate's budget is a total

The spending limit is a rolling window: a payment at ledger L stops counting at L + period. A mandate sets the period to its duration plus one, so nothing is freed while the rule is usable.

## 2026-12-17: the owner pays a mandate's storage rent up front

Contracts extend their records' storage lease to 30 days when they read them, at the sender's cost. The first payment of a new mandate would have cost 2,200,000 stroops (3,800,000 with 20 recipients), above our facilitator's 1,000,000 ceiling. Instead of raising the ceiling, creating a mandate sends a second owner transaction that extends those records to 30 days plus the mandate's duration. A payment then costs about 273,000 stroops.

## 2026-12-17: facilitator narrowed, and replay guard

This replaces the description of what our facilitator ignores, above. It ignores exactly one event: `spending_limit_enforced`, from the one spending limit policy address it is given, about the paying account. Asset, sender, recipient, amount, payer signature and ledger success are checked by the library as before. It also refuses an authorization it is already settling or has settled; the ledger refuses reuse on its own (`Error(Auth, ExistingValue)`), the guard stops a simultaneous second copy from costing a fee. The guard is in memory.

## 2026-12-17: an approval is a one-off rule with its own policy

Approved payments need to happen exactly once. A one-off mandate (small budget, short expiry) does not give that: the budget can be split into several payments. `one-time-payment-policy` (ours) holds a recipient and an exact amount, refuses anything else, and marks itself used in the same transaction as the payment, so a second copy fails. It requires the rule to expire. The per-payment max policy is left as it was.

Consequences: an approval does not count against the mandate's budget; it names a recipient and amount, not a URL; if the price changes, a new approval is needed; ending a mandate does not remove its approvals, so the backend (and the global pause) must. Creating one prepays its rule's storage rent: without that the approved payment cost 1,061,298 stroops, above the facilitator's ceiling; with it, 18,705.

The one-time link and passkey confirmation in front of this are build step 7.

## 2026-12-17: one payment function, which dry-runs first

`payUrl` (`core/src/pay.ts`) takes the service's quote, simulates that exact payment, and only then signs and sends it. The x402 client on its own hides why a payment was refused. The reason given is that of the **first** policy that fails; a payment can break several limits. It also reads at most 64 KiB of what a service returns. The demo agent, and later the backend and the MCP server, use it.

## 2026-12-17: receipts trust the chain for payments

Payments come from the USDC contract's `transfer` events for the account (Soroban RPC), with the rule read from each transaction's authorization payload, so approvals are attributed too (they emit no policy event). The agent's reports add the URL, the seller's description and hashes, and are used only when recipient and amount match the chain. Refusals are recorded from the reports, which is all there is.

SQLite through Node's built-in `node:sqlite`: no native package for someone cloning the repo. The backend is a library for now; whether it needs its own HTTP service is decided with the app (step 6).

The request hash is of `GET <url>`; the response hash is of at most the first 64 KiB.

## 2026-12-17: retries for the public testnet servers

Requests to the three Stellar testnet hosts are retried when they fail, are refused as busy, or their reply is cut off or empty. The SDK's HTTP library swallows an error while reading a reply and then crashes on the missing data. Everything we send those hosts is safe to send twice. Shops and facilitators are never retried.

## 2026-12-17: pause and freeze are in the account contract

Removing rules to stop an agent takes one transaction per rule, and Stellar allows one contract call per transaction. The account now has two switches, checked in `__check_auth` before anything else: `pause` (all agents) and `freeze(signer)` (one agent, every rule it is on). Errors 5001 and 5002. `Default` rules are exempt so the owner cannot lock themself out. Freeze looks at the rule's signers, not at who signed, so leaving a signature out does not get round it.

## 2026-12-17: the owner is a Stellar account, not a raw key

The account's owner signer is `Delegated(G...)`. An `External` ed25519 owner must sign the account's own digest, which Freighter cannot produce; a delegated owner approves with `require_auth`, covered by an ordinary transaction signature. Checked on testnet. Owner actions are written once as flows that yield transactions to sign (`core/src/owner.ts`): scripts sign them with a key, the app will hand them to a wallet.

The app will offer Freighter, plus a clearly labelled demo mode that signs on the server with the testnet key, for anyone without the extension. Passkeys were not chosen: support for our account version was unconfirmed.

## 2026-12-17: the app follows the owner's design

The landing page, app screens and approval link are a port of the supplied design, matched pixel for pixel before any data was connected, then wired. Wording was changed only where it described something that is not true (passkeys, rule removal for pause and freeze, approvals as a budget, one signature per mandate). The five test services take the design's names and prices; they are ours.

## 2026-12-17: screens poll one snapshot

`/api/state` returns everything the screens show, read from the chain and the database, and the app polls it. One shape to type and test; no websockets to run. The live demo agent runs inside the app server.

## 2026-12-17: approval requests

A refusal for an unlisted recipient, the per-payment max or the budget files a request; a pause, freeze or ended mandate does not. The link holds an unguessable token, lapses after 15 minutes, and is taken with a single conditional database update, so it works once; the one-time policy makes the payment work once on-chain. Our own agent makes the approved payment at once. Rejecting needs no signature, since nothing on-chain changes.

The x402 client's default cap of $1 per payment is switched off: amounts are limited by the contracts.

## 2026-12-17: Gate 2 passed, so the assistant connection stays

A real client (Claude Code 2.1.351) connected by OAuth, paid a test endpoint inside a mandate, was refused outside it, proposed a mandate that could not be used until the owner approved it, and was cut off in the same session when the owner revoked it.

## 2026-12-17: the MCP server and authorization server live in the app

One process and one database, so revoking takes effect on the next call and there is nothing extra to run. The MCP side is stateless (`@modelcontextprotocol/server`, which serves the current and the 2025 protocol versions). We use 2.5.0: 2.6.0 was published hours before we would have installed it.

The SDK has no authorization server, so ours is written to the specification (`backend/src/oauth/`) and tested. It supports dynamic client registration, which the current specification keeps only for compatibility, because Claude Code registers that way; Client ID Metadata Documents are not supported.

## 2026-12-17: one key for connected assistants

Every connected client spends with `ASSISTANT_SECRET`, so they share its mandates, and revoking ends them all. A key per connection would separate them; it was not needed for one owner and one assistant. The server holds this key. In demo mode the same process also holds the owner key, which the MCP code is never given.

## 2026-12-17: assistants pay only listed services

`pay` accepts only the URLs from `list_services`. Fetching any address an assistant names would let it (or text it has read) reach things on the server's network.

## 2026-12-18: who counts as the owner once the app can be reached from outside

Demo mode signs with the testnet owner key for whoever reaches the page. That is fine on this machine and dangerous on a public address, so it now applies only to requests whose Host is this machine. Anything else (turning down a request, revoking an assistant, letting one in, making an access token, running the live demo) needs the owner to have signed in: connecting the wallet signs a SEP-10 challenge once and the server keeps an eight hour session (an HttpOnly, same-site cookie, held in memory as a hash). Changes that carry a transaction of their own were already proved by its signature. Reading the account's state is still open; it is a testnet account.

## 2026-12-18: access tokens for clients that cannot sign in with OAuth

xAI's API tool takes a fixed token in a header. The owner makes one in the app (name, 1 to 90 days); it is shown once, only its hash is kept, it has no refresh token, and it belongs to a grant of its own, so **Revoke** ends it like any connection. It reaches only the assistant's key and its mandates.

## 2026-12-18: changing a mandate is an end and a new start

A rule's terms cannot be edited on-chain. **Change** opens the dialog with the mandate's terms and, on confirm, creates the new mandate first and then ends the old one, so there is never a gap. If the second step fails the owner is told, and both run until they end the old one. The new mandate has a fresh budget; money already spent stays spent.

## 2026-12-18: a proposal's link opens the draft and approves nothing

`propose_mandate` returns a link to the app's drafts. Only the owner, signed in, can approve it there. A link in an assistant's hands is not an approval.

## 2026-12-18: the database waits for its other users

The app, the MCP server and the command-line scripts share one SQLite file. By default SQLite fails at once when another process is writing (`database is locked`). The stores now use write-ahead logging and wait up to five seconds.

## 2026-12-18: the connect card shows one assistant's steps at a time, and each connection has its own row

Claude Code, ChatGPT and other apps need different clicks, so the Agents screen has a choice of the three with the shared server address above it, and a list of what is connected with a Revoke on each row. All connections still spend with the one assistant key and share its mandates, and the card says so; a key for each connection would separate them. Grok has no entry: how its connector page signs in could not be confirmed.

## 2026-12-18: a Dockerfile for hosting

Keys come from environment variables, the records live in `/app/data` (a volume), and the server listens on every interface at `$PORT`. Hosting needs demo mode off. Because the app loads `.env` if one exists, the image excludes it.

## 2026-12-18: accounts with a passkey, for everyone

A real product cannot ask each person to import a key. The default is now a passkey: the device makes a P-256 key, its public half is the account's owner (`Signer::External(webauthn verifier, key)`), and each owner action is approved by the device signing the account's authorization digest. The verifier is OpenZeppelin's WebAuthn module in a small contract (`contracts/webauthn-verifier`); it receives the signature as the XDR of the assertion, requires the user-verified flag, and needs a low-S signature, which the server converts from the device's DER form. A Stellar wallet remains an option.

The server pays the fee: the transaction's source is the sponsor key, and the passkey's signature is the only authority over the account. The browser never builds a transaction; the server builds it and sends back only the digest to approve, so a client cannot make the sponsor pay for something of its own choosing. A run waits (up to five minutes) for the browser's answer.

An account's address is fixed by its passkey's id (the salt), so asking twice finds the same account. Sign-in is a server-checked WebAuthn assertion (right ceremony, a challenge issued here and used once, this website, user verified, valid signature) and gives an eight hour session tied to that account.

The passkey belongs to a website (`rpId`). It is a setting and cannot change without stranding accounts, which is why backup signers matter. New accounts start with a little test USDC from the sponsor, rate limited, so a newcomer has something to try.

Not yet: assistants for passkey accounts (the assistant key and its connections are still the app's own), and backup signers. Until assistants are per account, a passkey session cannot connect, revoke or create tokens for them, and cannot be used to authorize one.

## 2026-12-18: every account has its own assistant

An assistant's key and its connections now belong to one account. The key is derived (HMAC of the master `ASSISTANT_SECRET` with the account's address, as an ed25519 seed), so there is nothing to store or fund: it only signs, and payments are simulated from the sponsor's account. The app's own account keeps the master key itself, so mandates made for it earlier still work; connections made before this were given to it when the database was opened.

A connection is made for the account of whoever says yes on the consent page: a person signed in with a passkey (or one who makes an account there and then), or the app's owner. The MCP server resolves the token's grant to its account and builds everything from that account alone: its mandates, its receipts, its drafts. Revoking, listing and making access tokens are scoped the same way, and an id from another account is simply unknown.

The shape of the isolation test (two people, each with a passkey and an assistant, one account made on the consent page) is the check that matters; it is in the scratchpad as a browser script, and the underlying parts have unit tests.

## 2026-12-19: a backup passkey is a second owner rule

An owner rule with two signers would need both to sign. A backup is therefore a rule of its own (`Default` context, no policies, no end) holding the second passkey: either passkey authorizes alone, each on its own rule id, and either can remove the other's rule. The owner flows take the rule id from the authorizer, so a call is signed under the passkey's own rule. Checked on testnet: the backup alone paused and resumed the account, each passkey was refused on the other's rule, and the backup removed the lost first one.

The server keeps each passkey with its rule id (`account_signers`), signs in with any of them, and remembers which one opened a session, since that one approves the session's owner actions. It refuses to remove the passkey a session is using and the account's last one, because the contract would allow both and lock the account. A second passkey is made first (on the new device), then approved by an existing one, so adding it takes a touch on each; the passkeys already on the account are excluded so the same device is not offered twice.

## 2026-12-19: approval links sign in with a passkey

The one-time link belongs to an account's request, so someone who is not signed in is asked to sign in with their passkey, which also works on a phone that holds it. A stranger sees only the sign-in. Approving is the same passkey owner action as anywhere else, and the link still works once.

## 2026-12-19: a welcome screen for first-time visitors

With nobody signed in and passkeys on offer, a visitor is welcomed instead of being dropped into the app's own example account, which stays one tap away ("Look around first"). Demo mode, a remembered wallet and a signed-in session skip it.

## 2026-12-19: a wallet is another kind of backup owner

A Stellar wallet is added as an owner rule holding `Signer::Delegated(address)`, the same kind of signer the app's own account has. Under it the wallet signs the transaction itself and approves the account's authorization by being its source, so it pays its own fee; the owner flows take a rule id for it, as they do for a second passkey. Checked on testnet: the wallet alone paused and resumed the account, was refused on the passkey's rule (and another wallet on its own), and removed the passkey that held the other rule.

A wallet that owns an account signs in with the same SEP-10 challenge as the app's own owner; the server finds the account it owns from the wallet's address and opens a session for it that remembers the wallet, so its actions go the wallet's way. Passkey sign-in is only for passkeys. An owner cannot remove itself, nor the account's last owner, and a wallet session cannot act as a passkey.

## 2026-12-19: the page decides what to show before the account has loaded

Loading an account reads testnet and takes seconds, and the app's empty shell used to show meanwhile, then give way to the welcome screen. A quick answer to "who is asking" (`/api/me`, no chain reads) now decides first, and until an account has loaded the page shows only a plain loading screen, never the dashboard. A recording of every paint on a first visit checks that.

## 2026-12-19: money in and out of a passkey account

A passkey account is a contract, so people put money in by sending USDC to its `C...` address, and get a little test money from a faucet (the sponsor key, once a day per account, the amount is `ARCHE_FAUCET_USDC`; a failed attempt gives the day's slot back). Money goes out as an owner action: a plain USDC `transfer` from the account, approved by whichever owner rule is signing (a passkey, or a wallet signing the transaction itself). No contract changed: the account already lets an owner call the token.

Payments out are recorded in their own table and left out of the receipts the agents see, because they are not agent payments and do not belong in Activity or budgets. The page checks the address and amount before asking anything of the passkey, and asks to confirm, because a payment on a blockchain cannot be taken back. The token's refusal for an address with no USDC set up (contract error 13) is turned into a plain sentence. An anonymous request that claims to be a passkey now gets "sign in" (401) instead of a misleading 403.
