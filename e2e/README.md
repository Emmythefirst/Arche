# Browser tests

Real-browser tests of the app on Stellar testnet: Chromium with a virtual passkey device (a built-in test authenticator), a fresh server and an empty data folder for each suite. They drive the same buttons a person does and check the result on-chain or through the app's own API, so they take minutes, not seconds.

| Suite | What it proves |
|---|---|
| `passkey-ui` | Create an account with a passkey, pause and resume it on-chain, stay signed in, sign out and back in, refused without a session |
| `onboarding-ui` | Welcome screen, get-started card, a backup passkey, the Security screen, an approval link that signs in first |
| `signin-ui` | Sessions survive a server restart and end when they expire or the passkey is removed |
| `money-ui` | Balance, deposit address and QR code, faucet, sending money out with checks and confirmation |
| `delete-ui` | Deleting an account: refused with money in it or without the word, then done; the old passkey no longer gets in |
| `wallet-backup` | A Stellar wallet as another owner (with a key standing in for the extension) |
| `assistants-ui` | Connecting an assistant through OAuth from the consent page, per-account isolation, revoke |
| `two-assistants` | Two apps on one account are two agents: separate mandates, freeze and revoke; reconnecting reuses the agent |
| `drafts-ui`, `draft-edit-ui` | An assistant's proposed mandate waits under Approvals; approve, reject, or edit it first |
| `demo-agent-ui` | **Watch Atlas work live** on a passkey account: real payments, refusals and an approval |
| `budget-ui` | The daily test-money budget and the messages when it runs out |

## Run

```sh
pnpm setup:testnet && pnpm deploy:testnet --fresh   # once: testnet keys, contracts, an account
pnpm app:build                                      # the tests run the built app
pnpm e2e:install                                    # once: Playwright's headless Chromium
pnpm e2e                                            # every suite, one after another
pnpm e2e passkey-ui money-ui                        # or just some
```

On Linux, Chromium needs `libnspr4`, `libnss3` and `libasound2` (`apt install libnss3 libnspr4 libasound2`). Set `E2E_CHROME` to use another browser binary, `ARCHE_E2E_URL` for another address (the passkey's website is part of the account, so it must match the server's `ARCHE_PUBLIC_URL`, which the runner sets), and `E2E_OUT` for where screenshots go (default: your temp folder).

Things to know:
- They use the public testnet, which sometimes drops a request: rerun a suite that stops on a network error.
- New accounts draw test USDC from the sponsor key (`SPONSOR_SECRET` in `.env`). Suites that do not need money set the daily budget to 1, so none is given; others use the default 5 per account. Refill with `pnpm setup:testnet` if the sponsor runs low.
- Each suite gets its own `ARCHE_DATA_DIR`, deleted afterwards, so nothing reaches `data/arche.db`.
- Not covered here: a real Varial/Freighter extension, and real Claude or ChatGPT clients (see `docs/gate2-test-log.txt` for a Claude Code run).
