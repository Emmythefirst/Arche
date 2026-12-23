# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: working on testnet.** The owner creates, pauses and ends mandates from the app, a scripted agent pays x402 endpoints under one inside limits the contracts enforce, and a refused payment can be approved once through a one-time link. Anyone can open an account with a passkey. A real assistant (Claude, in the chat app or Claude Code) can connect through MCP with OAuth and spend only inside mandates given to it.

**Try it:** <https://arche-production-34f69220.up.railway.app> (testnet, nothing has real value). Press **Get started**, create an account with a passkey, then press **Watch Atlas work live** and approve one mandate: our scripted agent pays, is refused and asks you to approve a payment, all on testnet.

<p>
  <img src="docs/screenshots/mandates.png" alt="Running mandates shown as boarding passes in a fan: what is left, the budget, the maximum per payment, when it ends and where it can pay" width="540">
  <img src="docs/screenshots/approve-phone.png" alt="A one-time approval link on a phone: the agent wants to pay more than the per-payment maximum, and the owner slides to approve" width="250">
</p>

<sub>Screenshots from a fresh clone on testnet: real mandates, payments and refusals by our scripted agent, Atlas.</sub>

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm top-up          # tops the account up with testnet USDC (pnpm top-up 25 for 25)
pnpm demo             # the story in the terminal: mandate, payments, refusals, an approval, pause, done
pnpm receipts         # reads new payments from testnet and prints every receipt
pnpm check:mandates   # checks every mandate limit on testnet (a few minutes)
pnpm check:approvals  # checks that an approval pays exactly once
pnpm check:passkey    # checks that passkeys can own an account on testnet, including a backup passkey
pnpm test && pnpm typecheck
(cd contracts && cargo test)
pnpm app:build && pnpm e2e:install && pnpm e2e   # browser tests of the app on testnet, with a virtual passkey device (see e2e/README.md)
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
| `/docs` | How to use Arche, and what it does and does not promise |
| `/app` | The owner's screens. Each has its own address, so refresh and the back button work: `/app` (Home), `/app/mandates`, `/app/approvals`, `/app/activity`, `/app/agents`, `/app/dry-run`, `/app/money`, `/app/settings`, `/app/security` |
| `/approve/<token>` | The one-time link for a refused payment, made for a phone |
| `/connect` | Where the owner lets an assistant in, or does not |
| `/mcp` | The MCP server an assistant talks to |

Running mandates are boarding passes held in a fan: flip through them with a click, the arrow keys or a swipe, and open the front one for its receipts and to change it, mark it done or end it early. Agents are behind the sparkle button; Settings and Dry run are in the profile menu.

Press **Watch Atlas work live** on Home. Our scripted agent buys from five test services inside a mandate, is refused twice, and asks for one payment to be approved. Every step is a real payment or refusal on testnet (about two minutes). It works on an account made with a passkey too: you approve its mandate like any other, it has a key of its own for your account, and the button stays until you connect an assistant. It pays about $1.90 of test money, and $2.40 more if you approve the refused payment.

**Signing.** Most people [sign with a passkey](#accounts-with-a-passkey). The app's own account, the one `setup:testnet` and `deploy:testnet` make, is owned by an ordinary Stellar account. Connect a Stellar wallet ([Varial](https://varialwallet.com), formerly Freighter, on Test Net) holding that account to sign yourself. For anyone without it, **demo mode** (`ARCHE_DEMO_MODE=1`, on by default in `.env.example`) signs on the server with the testnet key, and says so on screen. The server listens on this machine only and refuses requests from other websites.

The screens follow our design. `pnpm check:app` (with the app running) drives its actions and checks each on testnet.

## Connect an assistant (MCP)

With the app running (`pnpm app`), in any folder:

```sh
claude mcp add --transport http arche http://localhost:3000/mcp
claude mcp login arche      # or /mcp inside Claude Code
```

(**Agents → Connect an app** shows these steps with copy buttons.) The browser opens a consent page. Allow it, then in the app create a mandate and pick the assistant as its agent, and ask the assistant something like *"Use Arche: what can you buy, and get me the uptime signals."* Use `localhost`, not `127.0.0.1`: tokens are issued for that exact address (`ARCHE_PUBLIC_URL` changes it).

| Tool | What it does |
|---|---|
| `list_services` | The paid services, prices and whether they are recognized |
| `list_mandates` | The assistant's running mandates and what is left |
| `pay` | Pays a listed service inside a mandate. A refusal says why and, if you could overrule it, returns a one-time approval link |
| `request_approval` | Asks you to allow one refused payment |
| `propose_mandate` | Drafts a mandate, with one budget or one that renews daily. It allows nothing until you approve it under **Approvals** (also under **Mandates → Drafts**), as written or after **Edit**: the server checks the owner's changes like a new mandate's and keeps the proposing agent |
| `get_receipts` | Its own payments and refusals |

- Each app has **its own key**, never the owner's, and is one agent per account. Keys are derived from `ASSISTANT_SECRET`, the account's address and the app, so nothing is stored, one person's assistant can never act on another's account, and Claude and ChatGPT on one account never share spending power. An app is told apart by the website it signs in through (claude.ai, chatgpt.com), not by the name it gives itself; an app on the person's own computer goes by its name, and an access token is an app of its own. Connecting the same app again, for example to refresh it, uses the same agent, so its mandates carry on. The account's first connection keeps the account's key (the app's own account uses `ASSISTANT_SECRET` itself), so what was set up earlier keeps working. The contracts hold each to the mandates made for its key even if the MCP server misbehaves, and Freeze and pause stop it whatever its token says.
- **OAuth** follows the MCP authorization specification: protected resource and server metadata, dynamic client registration, PKCE, resource indicators, issuer in the response, 15 minute access tokens, rotating refresh tokens. Only hashes of codes and tokens are stored. The owner signs in by signing a SEP-10 challenge with their wallet, or through demo mode.
- **Revoke** (on each assistant's tab under Agents) ends that one connection, or all of them from **Connect an app**; the next call is refused. Its mandates stay until you end them, and **Freeze** stops one assistant spending without disconnecting it.
- Services can only be ones in `list_services`, so the server never fetches an address the assistant made up. What a seller returns is cut to 4,000 characters and labelled untrusted.
- Each app appears under **Agents** as a tab named for it ("Claude", "ChatGPT", and "Claude #2" only if a different app also calls itself Claude), with its own history, mandates, Freeze and Revoke. Revoke ends every connection that app has made. **New mandate** lists each by name, and an assistant can only see and spend inside the mandates made for it.

### ChatGPT and other apps

Under **Agents → Connect an app**, **Add Arche to an assistant** has a choice for Claude Code, ChatGPT and other apps, each with its own short steps, and a list of what is connected with a **Revoke** on every row.

**Claude's chat app**, added as a custom connector, has proposed a mandate, paid, been refused and had the payment approved against the hosted app. **ChatGPT** has connected to the hosted app, proposed a mandate, and paid inside it once the owner approved it. Both rest on the same standards (streamable HTTP, dynamic client registration, PKCE, the resource and issuer in every response, tools marked read-only or not). A website assistant connects from the internet, so it cannot reach `localhost`: the app must be [hosted](#hosting-the-app) or behind a tunnel first.

- **Claude (chat):** Settings, Connectors, Add custom connector. Paste `<your address>/mcp`, then allow it on the consent page.
- **ChatGPT:** Settings, Apps & Connectors, Advanced settings, Developer mode, then Create. In each chat, press **+** and choose Arche so its tools are switched on there; if they are missing, press Refresh on the connector and start a new chat. Paste `<your address>/mcp` and choose OAuth. ChatGPT registers itself; allow it on the consent page that opens.
- **Apps that read a config file** (Cursor, VS Code and similar) take `{"mcpServers": {"arche": {"url": "<your address>/mcp"}}}`.
- **Bots and scripts** cannot sign in, so on the Agents screen choose **Other app** and **Create access token**. It is shown once, expires (up to 90 days), spends only inside the assistant's mandates, and **Revoke** ends it. Send it as `Authorization: Bearer <token>`.
- **Grok** has not been tried: its custom connectors appear to support this sign-in, but we have not connected it.

### Hosting the app

```sh
docker build -t arche-app .
docker run -p 3000:3000 -v arche-data:/app/data \
  -e FACILITATOR_SECRET=... -e ASSISTANT_SECRET=... -e AGENT_SECRET=... -e SPONSOR_SECRET=... \
  -e ARCHE_DEMO_MODE=0 -e ARCHE_PUBLIC_URL=https://your.address arche-app
```

Without Docker: `pnpm app:build && PORT=3000 pnpm app:serve` (listens on every interface).

- **Keys** come from environment variables (testnet keys; `pnpm setup:testnet` makes them in `.env`). The server needs `FACILITATOR_SECRET`, `ASSISTANT_SECRET` and `AGENT_SECRET` (the demo agent; each passkey account's demo key is derived from it), and `SPONSOR_SECRET` for passkey accounts. It never needs `OWNER_SECRET` unless demo mode is on.
- **Turn demo mode off** (`ARCHE_DEMO_MODE=0`) and do not put a `.env` in the image: the app loads `.env` when one exists, which would switch demo mode back on. Even then demo mode is only honoured for requests addressed to the machine itself, never for ones that arrive on your public address.
- **The owner signs in with a wallet** (Varial, formerly Freighter), so the account's owner must be a wallet you hold: deploy with `--owner G...`, or import the `.env` owner key into Freighter.
- **Mount a volume at `/app/data`**: it holds the records of your mandates, receipts and connections. The chain is the source of truth for payments, but the names of your mandates live only here.
- **`ARCHE_PUBLIC_URL`** is the address people reach the app at, with `https`. Assistant tokens are issued for exactly that address. On Railway it is taken from the service's domain, so you can leave it out.
**On Railway** (steps from [Railway's documentation](https://docs.railway.com); the root `Dockerfile` is detected automatically):

1. New Project, then Deploy from GitHub repo, and choose this repository.
2. In the service's **Variables**, add `FACILITATOR_SECRET`, `ASSISTANT_SECRET`, `AGENT_SECRET`, `SPONSOR_SECRET` (from your `.env`) and `ARCHE_DEMO_MODE=0`.
3. Add a **Volume** (command palette, or right-click the canvas), attach it to the service and mount it at `/app/data`. Volumes are mounted when the container starts, so they are not there at build time.
4. In **Settings, Networking, Public Networking** press **Generate Domain**. The app listens on Railway's `PORT`; if it asks for the port, use the one the deploy log shows.
5. Open `https://<that domain>/app` and create an account with a passkey. To run the app's own account instead, choose **I use a Stellar wallet** and sign once with the wallet that owns it (see above).

Re-deploying a service with a volume has a short downtime, because Railway will not run two copies on one volume.

- The account in `deployments/testnet.json` belongs to the repository's owner; to host your own, run `pnpm deploy:testnet --fresh --owner G...` first.

A [log of a full run with Claude Code](docs/gate2-test-log.txt) shows it paying inside a mandate, being refused outside it, proposing a mandate, and being cut off.

## Accounts with a passkey

**What you get:** an Arche account. It is a *smart wallet* on Stellar: a contract that holds your USDC and your mandates, with its own address (`C...`). Your passkey is the key that controls it, so there is no separate wallet app, no seed phrase and no secret key to keep.

Anyone can make an account with just their device, with no wallet, no secret key and no XLM: **Create account with a passkey**, then confirm with a fingerprint, face or the device PIN. The passkey becomes the account's owner on-chain, and every owner action (creating a mandate, approving a payment, pausing) is approved by touching it again. Arche never sees the key. A returning person chooses **Sign in with a passkey**.

- **On-chain:** the account's owner is a passkey signer checked by our verifier contract, which uses OpenZeppelin's WebAuthn checks and insists that the device verified the person. Pause and freeze, mandates and all their limits work the same as for a wallet owner.
- **Fees and test money:** the server's sponsor key (`SPONSOR_SECRET`) pays the fees, and gives each new account a little test USDC (`ARCHE_FAUCET_USDC`, default 5), up to a day's budget (`ARCHE_FAUCET_DAILY`, default 100, counted from a ledger in the database so a restart does not reset it). When the budget or the sponsor's balance runs out, accounts are still made, just without the gift, and the page says so; the server logs a warning as the sponsor runs low (top it up with `pnpm setup:testnet`). Sign-ups are limited per address (3 an hour) and overall.
- **Each person has their own account:** their mandates, receipts, approvals and assistants are theirs alone. An assistant can send a newcomer straight to the consent page, where **Create an account and allow** makes their account and connects it in one step.
- **The website is part of the passkey.** A passkey only works on the address it was made on (`ARCHE_RP_ID`, by default the app's own address). Moving to another domain later would strand every account, unless it also has a backup signer, so set the domain you will keep before inviting people. Passkeys made on `localhost` do not work on your hosted address.
- **Staying signed in:** a sign-in lasts 7 days from the last time the app was opened, survives updates and restarts (only a hash of it is kept, in the database), and ends at once for a removed passkey or a deleted account. It only lets a person see their account and do what needs no transaction; everything that moves money or changes a limit is approved with the passkey again.
- **Backup passkeys:** a second passkey (on a phone, a security key or another computer) can be added on the **Security** screen. It becomes a second owner rule, a full owner on its own: either passkey can sign in and approve, and either can remove the other, so losing one device is not losing the account. The app asks for a backup until there is one, and refuses to remove an account's last passkey. Losing *every* passkey still loses the account.
- **Approval links on a phone:** the one-time link for a refused payment asks the person to sign in with their passkey (synced to their phone by iCloud, Google or a password manager), shows the request, and approves it with another touch.
- **Nothing opens without an account.** The landing page says **Get started** to a newcomer (and **Open the app** once this browser has signed in). The app then shows a welcome screen with Create your account, sign in, and "I use a Stellar wallet"; there is no way to look around first, and the server refuses an account's data to anyone who is not signed in with a passkey or a wallet. (Demo mode, on the machine running the app, is the one exception.) A new account opens on a get-started card.
- **Hide amounts:** the eye beside the balance on Home masks every amount on screen, on this device, and shows them again.
- **Settings:** display currency (any of about 40, with flags), appearance (light, dark or follow the device), connected assistants and access tokens, and sign out. **Delete account** (passkey accounts) removes the account from Arche: its mandates, receipts, drafts, passkeys and connected apps, and the sign-in. It is refused while the account holds any USDC, because nobody could reach that money from Arche afterwards, and it needs the word typed in. The account itself and its mandates stay on Stellar.
- **Adding and sending money:** the **Money** screen shows the account's balance and its address, to which USDC on the Stellar testnet can be sent from any wallet that can pay a contract address (`C...`), shown as text and as a QR code to scan. A passkey account can also take a little test money from the faucet (**Get test money**, once a day). **Send money out** pays any Stellar address: it shows what is about to happen, asks to confirm, then the owner approves it with the passkey (or the wallet owner by signing). Only an owner can send money out, an agent can only spend inside a mandate, and these payments are listed under *Sent out*, not in the agents' Activity. An address that has not set up USDC (a wallet with no USDC trustline) is refused, and nothing moves.
- **A Stellar wallet as another owner:** on the **Security** screen, **Add my Stellar wallet** adds a wallet (such as Varial, on Test Net) as one more owner, approved by the passkey you are signed in with. The wallet can then sign in on its own (**I use a Stellar wallet** on the welcome screen), approve actions by signing the transaction itself (so it pays its own small fee), and remove a lost passkey. A wallet is the other way to own an account: the app's own account is a wallet's.

## How it fits together

```mermaid
flowchart LR
  owner["Owner<br/>passkey on a phone or laptop"]
  assistant["Assistant<br/>Claude, ChatGPT or Claude Code"]

  subgraph server["Arche app server (Next.js, SQLite)"]
    ui["Owner screens<br/>mandates, approvals, activity"]
    mcp["MCP server with OAuth<br/>one agent key per connected app"]
    links["One-time approval links"]
    indexer["Indexer and receipts<br/>plain sentences, warnings, dry run"]
  end

  subgraph shops["Paid services (ours, for the demo)"]
    svc["Five x402 services"]
    fac["Our x402 facilitator<br/>verifies, settles, pays the fee"]
  end

  subgraph chain["Stellar testnet"]
    acct["Owner's smart account<br/>OpenZeppelin, with pause and freeze"]
    rule["A mandate is one context rule:<br/>an agent key plus three policies<br/>that must all pass"]
    pol["Spending limit (OpenZeppelin logic)<br/>Per-payment max (ours)<br/>Recipient allowlist (ours)"]
    once["An approval is a one-off rule:<br/>this seller, this amount, once (ours)"]
    verifier["WebAuthn verifier<br/>checks the owner's passkey"]
    usdc["USDC"]
  end

  owner -->|"creates and ends mandates,<br/>signs each with the passkey"| ui
  ui -->|"owner actions"| acct
  acct --- verifier
  acct --- rule
  rule --- pol
  acct --- once
  acct -->|"transfer"| usdc

  assistant -->|"MCP over OAuth"| mcp
  mcp -->|"pay: asks for a price,<br/>signs with its own key"| svc
  svc --> fac
  fac -->|"submits the payment"| acct

  mcp -->|"refused: files a request"| links
  links -->|"link on the owner's phone"| owner
  indexer -->|"reads USDC transfer events"| usdc
```

**A payment, step by step.** The assistant asks one of the listed services for something and gets a price. Arche simulates exactly that payment first, so a refusal can be explained in words. If it passes, the assistant signs with its own key (never the owner's) and the facilitator submits it. The account then checks the mandate's rule and **all three policies**; if any fails, the ledger refuses and nothing moves. A refusal the owner could overrule (an unlisted seller, an amount above the maximum, over budget) becomes a one-time link: approving it adds a one-off rule for that seller and that exact amount, which works once. The limits hold even if the app server is down or the agent misbehaves: the server's part is to build transactions, hold each assistant's scoped key (never the owner's) and record what happened, and the contracts decide.

## How a mandate is enforced

A mandate is one [context rule](https://docs.openzeppelin.com/stellar-contracts/accounts/context-rules) on the owner's smart account: an agent key that may pay USDC, under three policies that must **all** pass, until the rule expires or the owner removes it.

| Limit | Enforced on-chain by | Whose code |
|---|---|---|
| Budget, for the whole mandate or in any 24 hours | Spending limit policy | **OpenZeppelin's** library logic (`spending_limit`), in our wrapper contract |
| Maximum per payment | `tx-max-policy` | **Ours, unaudited** |
| Allowed recipients (1 to 20) | `recipient-allowlist-policy` | **Ours, unaudited** |
| Expiry, ending, which key may sign | Smart account context rules | **OpenZeppelin's** library (`stellar-accounts` 0.8.0), in our account and verifier contracts |
| Pause all agents, freeze one | The account's own check, before anything else | **Ours, unaudited** |
| An approved payment: this recipient, this exact amount, once | `one-time-payment-policy` | **Ours, unaudited** |

About "audited": OpenZeppelin published an [audit of release 0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits). It reviewed changes between two snapshots, including the spending limit and smart account code. The spending limit file in the release is unchanged from the audited snapshot; the smart account code has later changes. Our wrappers, our three policies and the pause and freeze check have not been audited. That includes the passkey (WebAuthn) verifier: it is a thin contract of ours that hands all the checking to OpenZeppelin's WebAuthn module, and we have not had it audited.

### A budget that renews

A mandate's budget is normally one pot. It can instead **renew every day**, for 7 or 30 days: the budget is then the most the agent can spend **in any 24 hours**. It is the same contract with a shorter window. The window rolls rather than resetting at midnight: money comes back 24 hours after it was spent. Before approving, the owner is shown the most it can add up to ("$2 a day for 30 days" is up to $60). An assistant can propose one (`renews_daily`). There are no scheduled payments: the agent still decides what to buy and when.

`pnpm check:mandates` shows a refill on testnet, with a window of seconds instead of a day.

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
- **Other currencies** (naira and about 40 more, chosen in Settings) use indicative rates from [ExchangeRate-API](https://www.exchangerate-api.com).

## Receipts

Each payment and each refusal gets one sentence, with the limit that refused it, for example:

> Atlas tried to pay Chainlens $2.40 for the full emissions history (2,100 rows). $2.40 is over the $1.00 per-payment max.

<img src="docs/screenshots/activity.png" alt="The activity list: each payment and each refused attempt as one plain sentence" width="720">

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
| WebAuthn (passkey) verifier | [`CAPFH2…H47Q`](https://stellar.expert/explorer/testnet/contract/CAPFH2WZT7NO4WS2P4CCJJDRCALU5YR4N63DX2WUHQJ6GPSAIORNH47Q) |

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

## Why this matters, and what comes next

AI assistants are starting to spend money, and the choices today are all-or-nothing: share a card, or fund a wallet and hope. A limit kept in an app's own database is only as good as that app. In Arche the limit lives in the account contract, so a payment over budget, to an unlisted seller or after the deadline is refused on the ledger whatever our servers are doing. And the unit is the one people already think in: not a daily number but *this job, this much, these sellers, until Friday*. The owner stays in the loop without being in the way: a refused payment becomes a one-time link on their phone, approved with a fingerprint, good for exactly that payment. It is for anyone who lets Claude or ChatGPT act for them and wants a hard ceiling per task. We expect individuals and small teams to come first, since they have nobody to review a card statement.

What is not solved yet, and the order we would do it in:

1. **Any seller, not just ours.** Stock x402 facilitators refuse an Arche account because OpenZeppelin's spending-limit policy emits an event they do not accept (see below). We expect the change to be small and to sit in one place: a facilitator that trusts events from policy contracts it is told about (as ours does), or a spending-limit policy that emits none. Neither is done yet.
2. **An audit** of our three policies, the passkey verifier and the pause and freeze check, before any real money.
3. **Sellers beyond our list.** The assistant can only pay the services we list, so the server never fetches an address a prompt made up; opening that up safely needs its own design.
4. **Mainnet**, only after the audit.

## What is real and what is not

- The contracts, payments and limits above are real testnet transactions.
- The five paid services are our own test endpoints and return made-up data. Their names are sample names, not real companies or partners. The agent is a script, not an AI.
- The list of recognized services is kept by us (`deployments/merchants.json`).
- **Demo mode is a convenience, not a boundary.** The server signs owner actions for whatever can reach it on this machine. An assistant's MCP tools cannot do that, but an assistant that also has a shell here could call the app, or read `.env`. For real separation, make your wallet the owner (`pnpm deploy:testnet --fresh --owner G...`) and turn demo mode off.
- The assistant connection is tested with Claude Code, Claude's chat app (proposing, paying, being refused, approval) and ChatGPT (proposing and paying). Other MCP clients may work; we have not tried them.
- **Signing with a wallet has only been tested with a stand-in key**, both for the app's own account and as a backup owner. It has not been tried with the real Varial (Freighter) extension.
- We run our own x402 facilitator (`backend/src/facilitator.ts`), because stock ones refuse an Arche account's payments. The stock Stellar scheme (`@x402/stellar` 2.34.0), including OpenZeppelin's hosted facilitator, accepts no contract event except the token transfer, and OpenZeppelin's spending-limit policy emits its own event on every payment. Its default fee ceiling (50,000 stroops) is also below the roughly 222,000 a payment under a policy needs. Ours ignores events from policy contracts it is told to trust (never anything that looks like a transfer) and allows a higher fee, and keeps every other check. It reaches into a private method of the library, so `@x402/stellar` is pinned exactly and the tests fail if it changes. The limitation: a third-party x402 merchant using a stock facilitator will refuse an Arche account, and our demo merchants use ours. A seller that wants to accept Arche accounts can run ours in place of a stock one: it is a library (`createScheme` in `backend/src/facilitator.ts`, built on `@x402/stellar`) that needs the seller's own fee key and the spending-limit policy address from `deployments/testnet.json`. We have only run it for our own five services.
- A mandate's recipients are fixed: to change them, end it and create another. Muxed (`M...`) destinations are refused.
- Creating a mandate costs the owner about 0.3 to 0.5 testnet XLM in fees and storage rent (approvals cost less). One mandate can make at most 815 payments (for one that renews, 815 in any 24 hours).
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
| `e2e/` | Browser tests: real Chromium, a virtual passkey, the built app on testnet ([how to run](e2e/README.md)) |
| `docs/` | Screenshots and the log of a Claude Code run |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and spending limit, and for the recipient guard our allowlist policy follows. [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
