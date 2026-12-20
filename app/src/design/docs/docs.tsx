/**
 * How to use Arche, and what it does and does not promise. Written for people using the app, newcomers first.
 * When a screen or a limit changes, this page changes with it.
 */
import type { Deployment } from "@arche/core";
import { AppLink } from "../landing-cta";
import { css } from "./styles";
import { Toc } from "./toc";
import type { Group } from "./toc";

const CONTENTS: Group[] = [
  {
    title: "Start here",
    links: [
      { id: "what", label: "What Arche is" },
      { id: "start", label: "Your first five minutes" },
    ],
  },
  {
    title: "Guides",
    links: [
      { id: "mandates", label: "Mandates" },
      { id: "approvals", label: "When a payment is refused" },
      { id: "assistants", label: "Connect an assistant" },
      { id: "stop", label: "Stopping an agent" },
      { id: "money", label: "Money" },
      { id: "account", label: "Your account and passkeys" },
      { id: "history", label: "Receipts, warnings, dry run" },
    ],
  },
  {
    title: "Reference",
    links: [
      { id: "enforced", label: "What the contracts enforce" },
      { id: "real", label: "What is real and what is not" },
      { id: "contracts", label: "Contract IDs" },
      { id: "help", label: "If something goes wrong" },
    ],
  },
];

const EXPLORER = "https://stellar.expert/explorer/testnet/contract";
const SOURCE = "https://github.com/Emmythefirst/Arche";

export default function Docs({ address, deployment }: { address: string; deployment?: Deployment }) {
  const mcp = `${address}/mcp`;
  const contracts = deployment?.contracts;
  const listed: [string, string | undefined][] = [
    ["Spending limit policy", contracts?.spendingLimitPolicy.id],
    ["Per-payment maximum policy", contracts?.txMaxPolicy.id],
    ["Allowed recipients policy", contracts?.recipientAllowlistPolicy.id],
    ["One-time payment policy", contracts?.oneTimePaymentPolicy.id],
    ["Agent key (ed25519) verifier", contracts?.ed25519Verifier.id],
    ["Passkey (WebAuthn) verifier", contracts?.webauthnVerifier?.id],
  ];

  return (
    <>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Geist+Mono:wght@400&display=swap" precedence="default" />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <header className="top">
        <div>
          <a className="mark" href="/" aria-label="Arche home">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <rect width="26" height="26" rx="8" fill="#445941" />
              <path d="M7 19V12.5a6 6 0 0 1 12 0V19" stroke="#EBFDE8" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="13" cy="13" r="1.8" fill="#EBFDE8" />
            </svg>
            arche
            <em>Docs</em>
          </a>
          <AppLink className="btn" />
        </div>
      </header>

      <div className="page">
        <Toc groups={CONTENTS} />

        <article>
          <h1>How to give an agent money, safely</h1>
          <p className="intro">Arche lets an AI agent spend for one job, inside limits you set. This page shows you how, and says plainly what those limits can and cannot do.</p>

          <section id="what">
            <h2>What Arche is</h2>
            <p>
              You make a <strong>mandate</strong>: a task, a budget, a most-per-payment, a list of services and an end time. An agent can pay only inside it. Contracts on Stellar check every payment, so the limits hold even if our servers are down or the agent
              misbehaves.
            </p>
            <p>You see every payment and every refused attempt as one plain sentence, and you can stop any agent at any moment.</p>
            <p className="note">
              <strong>Arche runs on Stellar testnet.</strong> The money is test USDC. Nothing here is worth anything, so try whatever you like.
            </p>
          </section>

          <section id="start">
            <h2>Your first five minutes</h2>
            <ol>
              <li>
                Press <strong>Get started</strong> and create an account with a passkey. You confirm with your fingerprint, face or device PIN. There is no password or seed phrase to keep.
              </li>
              <li>Your account starts with a little test money (usually $5).</li>
              <li>
                On Home, press <strong>Watch Atlas work live</strong> and approve one mandate. Atlas, our scripted demo agent, pays, is refused twice and asks you to approve a payment. It takes a few minutes and uses about $1.90, plus $2.40 if you approve.
              </li>
              <li>
                Then <a href="#assistants">connect your own assistant</a>, or create a mandate yourself.
              </li>
            </ol>
            <p>The demo card goes away once you have connected an assistant.</p>
          </section>

          <section id="mandates">
            <h2>Mandates</h2>
            <p>
              On <strong>Mandates</strong>, press <strong>New mandate</strong>. The running ones appear as passes you can flip through; open one to see its receipts.
            </p>
            <div className="ticket" role="img" aria-label="An example mandate: Research 20 DePIN projects, budget $5, at most $1 per payment, ending in 24 hours, held by Claude, able to pay two services">
              <div className="ticket-a">
                <p className="ticket-t">Research 20 DePIN projects</p>
                <dl>
                  <div>
                    <dt>Budget: the most it can ever spend</dt>
                    <dd className="num">$5.00</dd>
                  </div>
                  <div>
                    <dt>Per payment</dt>
                    <dd className="num">$1.00</dd>
                  </div>
                  <div>
                    <dt>Ends on its own</dt>
                    <dd>in 24 hours</dd>
                  </div>
                </dl>
              </div>
              <div className="ticket-b">
                <dl>
                  <div>
                    <dt>Who can spend it</dt>
                    <dd>Claude</dd>
                  </div>
                  <div>
                    <dt>Where it can pay</dt>
                    <dd>Chainlens, Signalboard API</dd>
                  </div>
                </dl>
              </div>
            </div>
            <h3>One budget, or one that renews</h3>
            <p>
              <strong>One budget</strong> is a single pot for a task, lasting 1 hour, 6 hours, 24 hours or 7 days. <strong>Renews every day</strong> is an allowance for 7 or 30 days: the amount is the most the agent can spend <strong>in any 24 hours</strong>.
            </p>
            <p>
              It does not reset at midnight. Money comes back 24 hours after it was spent. Before you approve, you see the most it can add up to: $2 a day for 30 days is up to $60.
            </p>
            <h3>Ending or changing one</h3>
            <ul>
              <li>
                <strong>Mark as done</strong> when the task is finished. A contract cannot tell that for you.
              </li>
              <li>
                <strong>End early</strong> to stop it now. Unspent money stays in your account.
              </li>
              <li>
                <strong>Change</strong> ends the mandate and starts a new one with a fresh budget, because a mandate cannot be edited.
              </li>
            </ul>
            <p>Arche does not schedule payments. The agent decides what to buy and when, inside the mandate.</p>
          </section>

          <section id="approvals">
            <h2>When a payment is refused</h2>
            <p>If an agent tries to pay a service that is not listed, more than the per-payment maximum, or more than the budget allows, the payment is refused. You can let that one payment through.</p>
            <ol>
              <li>The request shows up under Approvals, with a one-time link you can open on your phone. (Mandates your assistant proposes wait in the same place.)</li>
              <li>You see what the agent wants to buy and why it was stopped.</li>
              <li>Approve it, and confirm with your passkey. It allows that amount, to that seller, once.</li>
              <li>Atlas pays right away. A connected assistant has to try the payment again.</li>
            </ol>
            <p>The request lapses after 15 minutes. An approval goes beyond the mandate, so it does not use up its budget. Nothing can be approved while an agent is frozen, spending is paused or the mandate has ended.</p>
          </section>

          <section id="assistants">
            <h2>Connect an assistant</h2>
            <p>
              Your assistant connects to Arche through MCP. Each app is one agent on your account, with a key of its own that is never yours, and it can spend only inside mandates made for it. Your address for connecting is:
            </p>
            <pre>
              <code>{mcp}</code>
            </pre>
            <p>
              The same steps, with copy buttons, are in the app under the sparkle button, then <strong>Connect an app</strong>.
            </p>
            <p className="note">
              <strong>Connecting the same app again keeps its agent and its mandates.</strong> You can add Arche to Claude a second time, for instance to refresh it, and nothing is lost. Arche tells apps apart by the website they sign in through, not by the name they give themselves, so another app cannot pass as your Claude. For two separate agents from one app, create an access token for each under <strong>Other app</strong> and name them.
            </p>
            <h3>Claude, in the chat app</h3>
            <ol>
              <li>In Claude, open Settings, then Connectors, then Add custom connector.</li>
              <li>Paste the address above.</li>
              <li>Sign in with your passkey on the page that opens, and allow it.</li>
            </ol>
            <h3>Claude Code</h3>
            <pre>
              <code>{`claude mcp add --transport http arche ${mcp}\nclaude mcp login arche`}</code>
            </pre>
            <h3>ChatGPT</h3>
            <ol>
              <li>Open Settings, Apps &amp; Connectors, Advanced settings, turn on Developer mode, then press Create.</li>
              <li>Paste the address, choose OAuth, and allow it on the page that opens.</li>
            </ol>
            <p>In each chat, press <strong>+</strong> and choose Arche, so its tools are switched on there. ChatGPT has proposed a mandate and paid inside it once approved.</p>
            <h3>Other apps, bots and scripts</h3>
            <p>
              Apps that read a config file take <code>{`{"mcpServers": {"arche": {"url": "${mcp}"}}}`}</code>. A bot that cannot sign in can use an access token: under <strong>Connect an app</strong>, choose <strong>Other app</strong> and create one. It is shown once, lasts up
              to 90 days, and is sent as <code>Authorization: Bearer &lt;token&gt;</code>. Grok has not been tried yet.
            </p>
            <h3>Things to ask it</h3>
            <ul>
              <li>&ldquo;Use Arche: what can you buy?&rdquo;</li>
              <li>&ldquo;Propose a mandate to get uptime signals, $1, for one day.&rdquo;</li>
              <li>&ldquo;Propose a daily allowance of $1 for a week.&rdquo;</li>
            </ul>
            <p>A proposal does nothing until you approve it. It waits under <strong>Approvals</strong>, with a number on the tab and the bell, and on Home. You can also find it under Mandates, then Drafts. Decided proposals stay under Earlier decisions.</p>
            <p>You can approve it as written, reject it, or press <strong>Edit</strong> to change the budget, limit, length or services first. The page lists exactly what you changed, and it stays with the agent that proposed it.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>The assistant can</th>
                    <th>Tool</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>See the paid services and their prices</td>
                    <td>
                      <code>list_services</code>
                    </td>
                  </tr>
                  <tr>
                    <td>See its running mandates and what is left</td>
                    <td>
                      <code>list_mandates</code>
                    </td>
                  </tr>
                  <tr>
                    <td>Pay a listed service inside a mandate</td>
                    <td>
                      <code>pay</code>
                    </td>
                  </tr>
                  <tr>
                    <td>Ask you to allow a refused payment</td>
                    <td>
                      <code>request_approval</code>
                    </td>
                  </tr>
                  <tr>
                    <td>Draft a mandate for you to approve</td>
                    <td>
                      <code>propose_mandate</code>
                    </td>
                  </tr>
                  <tr>
                    <td>Read its own payments and refusals</td>
                    <td>
                      <code>get_receipts</code>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section id="stop">
            <h2>Stopping an agent</h2>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>To do this</th>
                    <th>Press</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Stop one agent spending, and let it carry on later</td>
                    <td>
                      <strong>Freeze</strong>, on its tab behind the sparkle button
                    </td>
                  </tr>
                  <tr>
                    <td>Stop every agent at once</td>
                    <td>
                      <strong>Pause everything</strong>, in the profile menu
                    </td>
                  </tr>
                  <tr>
                    <td>Disconnect an assistant</td>
                    <td>
                      <strong>Revoke</strong>, on its tab. Its mandates stay until you end them
                    </td>
                  </tr>
                  <tr>
                    <td>Stop one task</td>
                    <td>
                      <strong>End early</strong>, on the mandate
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>Freeze and pause are switches on your account on Stellar, so they work whether or not our servers are up.</p>
          </section>

          <section id="money">
            <h2>Money</h2>
            <p>
              <strong>Add money</strong> on Home shows your account&rsquo;s address (it starts with <code>C</code>) as text and a QR code. Any wallet that can pay a contract address can send USDC on Stellar testnet to it. You can also take a little test money from us,
              once a day, with <strong>Get test money</strong>. We have a daily limit across everyone, so it can run out.
            </p>
            <p>
              <strong>Send</strong> pays any Stellar address. You see what will happen, confirm, and approve with your passkey. Only you can send money out; an agent cannot. An address that has not set up USDC is refused and nothing moves.
            </p>
            <p>The amounts can be shown in about 40 currencies, at an indicative rate. The eye beside your balance hides them.</p>
          </section>

          <section id="account">
            <h2>Your account and passkeys</h2>
            <p>Your account is a smart wallet on Stellar: a contract that holds your USDC and your mandates. Your passkey is what controls it. Arche never sees the key.</p>
            <p className="note">
              <strong>Add a backup.</strong> Go to Settings, then Passkeys and backup. A second passkey on another device can do everything the first can. If you lose every passkey, the account cannot be recovered.
            </p>
            <ul>
              <li>You stay signed in for 7 days from the last time you opened the app. Moving money always needs your passkey again. Removing a passkey signs it out wherever it was signed in.</li>
              <li>
                A passkey works only on the website it was made on, which for this account is <code>{address}</code>.
              </li>
              <li>On the same screen you can add a Stellar wallet as another owner. This has only been tried with a stand-in key, not with the real Varial (Freighter) extension.</li>
              <li>
                <strong>Delete account</strong>, in Settings, removes your mandates, receipts and connections from Arche. It is refused while the account still holds money. The account itself stays on Stellar.
              </li>
            </ul>
          </section>

          <section id="history">
            <h2>Receipts, warnings and dry run</h2>
            <p>
              <strong>Activity</strong> lists each payment and each refusal as one sentence, with the limit that refused it. A payment says &ldquo;paid&rdquo; only if Stellar shows it. Refusals are recorded by Arche, because a refused payment never reaches the chain.
            </p>
            <p>
              <strong>Warnings</strong>, under the bell, are fixed rules and use no AI: a repeated purchase, an unrecognized seller, repeated refusals, spending much faster than usual, and a budget that will not last. They never stop a payment.
            </p>
            <p>
              <strong>Dry run</strong>, in the profile menu, checks a payment against every limit of a mandate without sending anything.
            </p>
          </section>

          <section id="enforced">
            <h2>What the contracts enforce</h2>
            <p>These are checked on Stellar, by the contracts, for every payment.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Limit</th>
                    <th>Whose code</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Budget, for the whole mandate or in any 24 hours</td>
                    <td>OpenZeppelin&rsquo;s spending limit, in our wrapper</td>
                  </tr>
                  <tr>
                    <td>Maximum per payment</td>
                    <td>Ours, not audited</td>
                  </tr>
                  <tr>
                    <td>Allowed services (up to 20)</td>
                    <td>Ours, not audited</td>
                  </tr>
                  <tr>
                    <td>Expiry, ending, and which key may sign</td>
                    <td>OpenZeppelin&rsquo;s smart account library, in our contracts</td>
                  </tr>
                  <tr>
                    <td>Pause everything and freeze one agent</td>
                    <td>Ours, not audited</td>
                  </tr>
                  <tr>
                    <td>An approved payment: that seller, that amount, once</td>
                    <td>Ours, not audited</td>
                  </tr>
                  <tr>
                    <td>Your passkey&rsquo;s signature</td>
                    <td>A thin contract of ours around OpenZeppelin&rsquo;s WebAuthn checks, not audited</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              What a contract cannot know: whether a task is finished, or whether what was bought was any good. Warnings, trust labels and receipt wording come from Arche, not from the chain.
            </p>
          </section>

          <section id="real">
            <h2>What is real and what is not</h2>
            <ul>
              <li>The contracts, payments, limits and refusals are real, on Stellar testnet.</li>
              <li>The five paid services are our own test services and return made-up data. Their names are sample names, not real companies or partners.</li>
              <li>Atlas, the demo agent, is a script, not an AI.</li>
              <li>The list of recognized services is kept by us.</li>
              <li>We run our own x402 facilitator. A seller that uses a standard one will refuse an Arche account&rsquo;s payments today.</li>
              <li>The assistant connection has been tried with Claude, in the chat app and in Claude Code, and with ChatGPT.</li>
            </ul>
          </section>

          <section id="contracts">
            <h2>Contract IDs</h2>
            <p>Each passkey account is its own contract: Settings has a link to yours. These are shared by every account.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Contract</th>
                    <th>On testnet</th>
                  </tr>
                </thead>
                <tbody>
                  {listed.map(
                    ([name, id]) =>
                      id && (
                        <tr key={name}>
                          <td>{name}</td>
                          <td>
                            <a href={`${EXPLORER}/${id}`} rel="noreferrer" target="_blank" title={id}>
                              {id.slice(0, 6)}…{id.slice(-4)}
                            </a>
                          </td>
                        </tr>
                      ),
                  )}
                </tbody>
              </table>
            </div>
            <p>
              The source code, transaction examples and developer instructions are on{" "}
              <a href={SOURCE} rel="noreferrer" target="_blank">
                GitHub
              </a>
              .
            </p>
          </section>

          <section id="help">
            <h2>If something goes wrong</h2>
            <div className="faq">
              <details>
                <summary>My assistant does not offer a daily allowance</summary>
                <p>It is still using the tool list from when you connected. Disconnect the Arche connector in your assistant and add it again.</p>
              </details>
              <details>
                <summary>ChatGPT says it cannot see Arche&rsquo;s tools</summary>
                <p>ChatGPT switches a connector on per chat. Start a new chat, press + and choose Arche. If the tools are still missing, open the connector in ChatGPT&rsquo;s settings, press Refresh, and start another new chat.</p>
              </details>
              <details>
                <summary>My assistant says it has no mandate</summary>
                <p>Each app is its own agent. Create a mandate and choose that assistant as the agent, or approve the draft it proposed.</p>
              </details>
              <details>
                <summary>I see &ldquo;Claude #2&rdquo; or another number</summary>
                <p>Two different apps are both calling themselves Claude. Your own Claude is the one you connected first. If you do not recognize the other, press Revoke on its tab.</p>
              </details>
              <details>
                <summary>The approval link no longer works</summary>
                <p>Links lapse after 15 minutes and work once. Ask the agent to try again to get a new request.</p>
              </details>
              <details>
                <summary>I cannot sign in on a new device</summary>
                <p>Use a passkey that syncs to that device, or the &ldquo;use a phone&rdquo; option your browser shows. Then add a backup passkey there.</p>
              </details>
              <details>
                <summary>No test money arrived</summary>
                <p>The daily amount for everyone may be used up. Try Get test money again tomorrow, or send testnet USDC to your address.</p>
              </details>
            </div>
          </section>
        </article>
      </div>
    </>
  );
}
