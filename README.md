# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: working on testnet.** The owner creates, pauses and ends mandates from the app, a scripted agent pays x402 endpoints under one inside limits the contracts enforce, and a refused payment can be approved once through a one-time link. A real assistant (Claude Code) can connect through MCP with OAuth and spend only inside mandates given to it.

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm demo             # the story in the terminal: mandate, payments, refusals, an approval, pause, done
pnpm receipts         # reads new payments from testnet and prints every receipt
pnpm check:mandates   # checks every mandate limit on testnet (a few minutes)
pnpm check:approvals  # checks that an approval pays exactly once
pnpm test && pnpm typecheck
(cd contracts && cargo test)
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value. `deploy:testnet` rewrites `deployments/testnet.json` with your own IDs. The public testnet servers sometimes drop a request; if a script stops on a network error, run it again.

`pnpm demo` starts the five test services in the same process. A scripted agent (not an AI) buys from them: four are on the mandate's list and one is not.

## The app

```sh
pnpm setup:testnet && pnpm deploy:testnet --fresh
pnpm app              # http://localhost:3000
```

| Page | What it is |
|---|---|
| `/` | Landing page. Its examples are illustrations, not live data |
| `/app` | The owner's screens. Each has its own address, so refresh and the back button work: `/app`, `/app/mandates`, `/app/activity`, `/app/approvals`, `/app/agents`, `/app/dry-run` |
| `/approve/<token>` | The one-time link for a refused payment, made for a phone |
| `/connect` | Where the owner lets an assistant in, or does not |
| `/mcp` | The MCP server an assistant talks to |

Press **Watch Atlas work live** on the overview. Our scripted agent buys from five test services inside a mandate, is refused twice, and asks for one payment to be approved. Every step is a real payment or refusal on testnet (about two minutes).

**Signing.** The owner is an ordinary Stellar account. Connect Freighter (on testnet) with that account to sign yourself. For anyone without it, **demo mode** (`ARCHE_DEMO_MODE=1`, on by default in `.env.example`) signs on the server with the testnet key, and says so on screen. The server listens on this machine only and refuses requests from other websites.

The screens follow our design. `pnpm check:app` (with the app running) drives its actions and checks each on testnet.

## Connect an assistant (MCP)

With the app running (`pnpm app`), in any folder:

```sh
claude mcp add --transport http arche http://localhost:3000/mcp
claude mcp login arche      # or /mcp inside Claude Code
```

(The app's **Agents** tab, on the assistant's tab, shows these steps with copy buttons for the command and the address.) The browser opens a consent page. Allow it, then in the app create a mandate and pick the assistant as its agent, and ask the assistant something like *"Use Arche: what can you buy, and get me the uptime signals."* Use `localhost`, not `127.0.0.1`: tokens are issued for that exact address (`ARCHE_PUBLIC_URL` changes it).

| Tool | What it does |
|---|---|
| `list_services` | The paid services, prices and whether they are recognized |
| `list_mandates` | The assistant's running mandates and what is left |
| `pay` | Pays a listed service inside a mandate. A refusal says why and, if you could overrule it, returns a one-time approval link |
| `request_approval` | Asks you to allow one refused payment |
| `propose_mandate` | Drafts a mandate. It allows nothing until you approve it under **Mandates → Drafts** |
| `get_receipts` | Its own payments and refusals |

- The assistant has **its own key** (`ASSISTANT_SECRET`), never the owner's. The contracts hold it to its mandates even if the MCP server misbehaves. Freeze and pause stop it whatever its token says.
- **OAuth** follows the MCP authorization specification: protected resource and server metadata, dynamic client registration, PKCE, resource indicators, issuer in the response, 15 minute access tokens, rotating refresh tokens. Only hashes of codes and tokens are stored. The owner signs in by signing a SEP-10 challenge with their wallet, or through demo mode.
- **Revoke** (Agents tab) ends every connection; the next call is refused.
- Services can only be ones in `list_services`, so the server never fetches an address the assistant made up. What a seller returns is cut to 4,000 characters and labelled untrusted.
- Everything connected shares one assistant key and therefore its mandates.

### ChatGPT and Grok

**Not tested with the real ChatGPT or Grok.** They are built to what their documentation asks, and everything below the first step is tested with stand-in clients. A website assistant connects from the internet, so it cannot reach `localhost`.

1. **Make the app reachable over https**, for example with a tunnel (`cloudflared tunnel --url http://127.0.0.1:3000` or `ngrok http 3000`), or by hosting it. Put the public address in `.env` as `ARCHE_PUBLIC_URL=https://...` and restart the app. Tokens are issued for that exact address.
2. **Use your wallet, not demo mode.** Requests from outside never get demo mode. Make a wallet the owner (`pnpm deploy:testnet --fresh --owner G...`, or import the `.env` owner key into Freighter) and press **Connect Freighter** in the app: you sign one message to sign in. Without that, an outside visitor cannot turn down a request, revoke an assistant or make a token.
3. **ChatGPT:** Settings, Apps & Connectors, Advanced settings, Developer mode, then Create. Paste `<your address>/mcp` and choose OAuth. ChatGPT registers itself; allow it on the consent page that opens.
4. **Grok:** we could not find how Grok's own connector page signs in. xAI's API remote MCP tool takes a fixed token instead: on the Agents tab press **Create access token**, and put it in the tool's `authorization` field with the server address as its URL. The token spends only inside the assistant's mandates, expires (up to 90 days), and **Revoke** ends it.

Anyone who can reach a public address can still **read** the account's state (balances, receipts, mandates). It is a testnet account; do not point a tunnel at one you would not show.

A [log of a full run with Claude Code](docs/gate2-test-log.txt) shows it paying inside a mandate, being refused outside it, proposing a mandate, and being cut off.

## How a mandate is enforced

A mandate is one [context rule](https://docs.openzeppelin.com/stellar-contracts/accounts/context-rules) on the owner's smart account: an agent key that may pay USDC, under three policies that must **all** pass, until the rule expires or the owner removes it.

| Limit | Enforced on-chain by | Whose code |
|---|---|---|
| Budget for the whole mandate | Spending limit policy | **OpenZeppelin's** library logic (`spending_limit`), in our wrapper contract |
| Maximum per payment | `tx-max-policy` | **Ours, unaudited** |
| Allowed recipients (1 to 20) | `recipient-allowlist-policy` | **Ours, unaudited** |
| Expiry, ending, which key may sign | Smart account context rules | **OpenZeppelin's** library (`stellar-accounts` 0.8.0), in our account and verifier contracts |
| Pause all agents, freeze one | The account's own check, before anything else | **Ours, unaudited** |
| An approved payment: this recipient, this exact amount, once | `one-time-payment-policy` | **Ours, unaudited** |

About "audited": OpenZeppelin published an [audit of release 0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits). It reviewed changes between two snapshots, including the spending limit and smart account code. The spending limit file in the release is unchanged from the audited snapshot; the smart account code has later changes. Our wrappers, our three policies and the pause and freeze check have not been audited.

### Stopping agents

The owner can **pause** every agent or **freeze** one, each with a single transaction. Mandates and approvals stay as they are and work again when lifted. Both bind token rules only: a `Default` rule is an owner's rule and is never stopped, so the owner cannot be locked out.

### Who the owner is

The smart account's owner is an ordinary Stellar account (a `Delegated` signer). Everything the owner does is a plain transaction signature, so a wallet such as Freighter can control the account. By default the owner is the testnet key in `.env`; `pnpm deploy:testnet --fresh --owner G...` makes a wallet the owner instead.

### Approvals

When a mandate refuses a payment the owner could overrule (unlisted recipient, above the maximum, over budget), a request is filed with a one-time link that lapses after 15 minutes. The owner can approve that one payment. It becomes a rule of its own: the agent may pay that recipient that exact amount, once, before it lapses. It does **not** draw on the mandate's budget: the owner is choosing to go beyond the mandate. It is tied to a recipient and an amount, not to a particular URL, because the chain cannot know what a payment is for.

### Warnings, dry run and history

- **Warnings** are fixed rules in our backend, no AI: the same purchase repeated, a seller we do not recognize, repeated refusals, spending much faster than usual, and a budget that will not last. They never stop a payment.
- **Dry run** evaluates a payment against every limit of a mandate, from its state on-chain. It sends nothing. A contract reports only the first limit that fails; the dry run shows them all.
- **History** per agent is counted from receipts. There are no scores. With demo data it shows how history reads, not real usage.
- The **naira view** uses an indicative rate from [ExchangeRate-API](https://www.exchangerate-api.com).

## Receipts

Each payment and each refusal gets one sentence, with the limit that refused it, for example:

> Atlas tried to pay Chainlens $2.40 for the full emissions history (2,100 rows). $2.40 is over the $1.00 per-payment max.

- **A payment is "paid" only if testnet shows it.** The indexer reads the token's transfer events and takes the rule from the transaction's authorization. A payment the agent reports but the chain does not show is "unconfirmed".
- **Refusals exist only off-chain.** Nothing is submitted, so the record comes from the payment client. A client that does not report leaves no trace of what it was refused.
- **Who and what for:** names and trust labels come from a list we maintain ([deployments/merchants.json](deployments/merchants.json)); anyone else is "unrecognized". The description is the seller's own text, shortened and marked as theirs.
- The public RPC keeps about 7 days of events, so the indexer has to run at least that often.

## On testnet

| Contract | ID |
|---|---|
| Smart account | [`CBKNHN…CYR4`](https://stellar.expert/explorer/testnet/contract/CBKNHNQCKLYKTYV2BZTR6JZI2DNHR3SLNPU5WL4ZA7K5PZBZOKTTCYR4) |
| Spending limit policy | [`CB6MSU…LGWT`](https://stellar.expert/explorer/testnet/contract/CB6MSUTXNEYGCLHKVM3EU6CHXRRDLZIUPWFSVMR6DDXUIC2ABPGMLGWT) |
| Per-payment max policy | [`CDFW5S…URTH`](https://stellar.expert/explorer/testnet/contract/CDFW5SUOLF5KJ22D77ESAIQ2PZJBBBHQENE7BPRUMK3JRVRY67KOURTH) |
| Recipient allowlist policy | [`CA7OII…EBQI`](https://stellar.expert/explorer/testnet/contract/CA7OIIOQQBAG74RGPXHFJS725YVC6HHN6BCJFXUA524ISA2HUVBYEBQI) |
| One-time payment policy | [`CCEK2X…U6NF`](https://stellar.expert/explorer/testnet/contract/CCEK2XJHOAUP5TPQK3G6GSOPEYZOEA34RA5VQ4NTXOQUAX6YW3YTU6NF) |
| ed25519 verifier | [`CB5L6P…BD3N`](https://stellar.expert/explorer/testnet/contract/CB5L6PPHQREWMALPT4KVECE43IBXLWIZYEHJSVPLNAWROMU6R4VABD3N) |

| What happened | Transaction |
|---|---|
| Demo: owner created the research mandate | [`44f2a948…`](https://stellar.expert/explorer/testnet/tx/44f2a948a433c6f9a30c294869cbfcc88872ad7d3c7f5707d5abaed12852ae24) |
| Demo: agent paid an x402 endpoint under it | [`18ff5823…`](https://stellar.expert/explorer/testnet/tx/18ff58234fe5055e7ae2f777292183ff1af281c207e2cb8344d6d1a3160bc424) |
| Demo: owner approved a refused payment | [`199e1ec5…`](https://stellar.expert/explorer/testnet/tx/199e1ec5b2b2e4f37091f72403df3ab9de4d5dc4a87b39511a70173a48665061) |
| Demo: the approved payment | [`254d54a9…`](https://stellar.expert/explorer/testnet/tx/254d54a92f03a460840296e869b919848f4c9fee24f7266f507b1d7b5542e31a) |
| Demo: owner paused all agents | [`d67a1791…`](https://stellar.expert/explorer/testnet/tx/d67a1791b8ce0e58d18902e97f2bb6dc1c1596351efe84c7c2efa651cd91e72e) |
| Demo: owner froze one agent | [`370cf81a…`](https://stellar.expert/explorer/testnet/tx/370cf81a4d77caf391f27622c16816d1757b4f4bfad1f015981fc42fb7a5185a) |
| Demo: owner ended the mandate | [`659a78eb…`](https://stellar.expert/explorer/testnet/tx/659a78eb3bfa78aded4eb5ac1da13ccbe5cbe50aa52cecfe8fcd313ed6973c0f) |
| Payment of exactly the per-payment max | [`8f83b166…`](https://stellar.expert/explorer/testnet/tx/8f83b1662e20e116e7f79a9cb1da6f548f36009106a93b8b3d552f56a1db53cc) |
| Two payments in one ledger: one applied | [`8dadbb5f…`](https://stellar.expert/explorer/testnet/tx/8dadbb5f173ae82f088dd666441f68e844d45448858f3aafc93bf733b19c09be) |
| and the other **failed on the ledger** (over budget) | [`4d4c12ae…`](https://stellar.expert/explorer/testnet/tx/4d4c12ae2a7ee10ea50ebc73b9a58c4bd573ffd63c52a685639a91acaa29f4de) |
| Two copies of an approved payment: one applied | [`2043699e…`](https://stellar.expert/explorer/testnet/tx/2043699eb7966d2facb4fea50458c0a0da3e8273da3e933259b90d8716dde740) |
| and the other **failed on the ledger** (already used) | [`b3d010ff…`](https://stellar.expert/explorer/testnet/tx/b3d010ffeffc6ecc9538d42dfa5b01245476797ec693abfe84f03dad64ea1782) |

Other refusals (above the max, unlisted recipient, expired, wrong key, paused, frozen, replay) are rejected before a transaction is applied, so they have no hash. The scripts above reproduce each one with its error code.

## What is real and what is not

- The contracts, payments and limits above are real testnet transactions.
- The five paid services are our own test endpoints and return made-up data. Their names are sample names, not real companies or partners. The agent is a script, not an AI.
- The list of recognized services is kept by us (`deployments/merchants.json`).
- **Demo mode is a convenience, not a boundary.** The server signs owner actions for whatever can reach it on this machine. An assistant's MCP tools cannot do that, but an assistant that also has a shell here could call the app, or read `.env`. For real separation, make your wallet the owner (`pnpm deploy:testnet --fresh --owner G...`) and turn demo mode off.
- The assistant connection is tested with Claude Code. Other MCP clients may work; we have not tried them.
- We run our own x402 facilitator. Stock facilitators reject a smart account payment that carries a spending limit, so a third-party merchant using one would refuse an Arche account. See [DECISIONS.md](DECISIONS.md).
- A mandate's recipients are fixed: to change them, end it and create another. Muxed (`M...`) destinations are refused.
- Creating a mandate costs the owner about 0.3 to 0.5 testnet XLM in fees and storage rent (approvals cost less). One mandate can make at most 815 payments.
- Ending a mandate does not remove approvals made for it. They lapse on their own.
- The contract cannot know whether a task is finished. The owner ends the mandate.

## Layout

| Folder | Contents |
|---|---|
| `contracts/` | Soroban account, verifier and policies (Rust) |
| `core/` | Smart account signing, mandates, approvals, x402 payments |
| `backend/` | x402 facilitator, indexer, receipts, approval requests, warnings, dry run, service list, MCP server and its authorization server |
| `app/` | Landing page, owner app (PWA) and approval link |
| `agent/` | The demo agent's task and the test services |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup, deploy, demo and on-chain checks |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and spending limit, and for the recipient guard our allowlist policy follows. [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
