import "server-only";
import { cookieValue, isLocalHost } from "@arche/backend/owner-auth";
import { Sessions } from "@arche/backend/oauth/signin";
import type { Deployment } from "@arche/core";
import type { AccountRecord, SignerRecord } from "@arche/backend/store";
import { sponsorKey } from "./accounts";
import { demoModeAvailable, store } from "./context";
import { publicUrl } from "./oauth";

/**
 * Who counts as the owner for changes that need no transaction of their own,
 * such as turning down a request or letting an assistant in.
 *
 * - On this machine in demo mode: whoever reaches the page. The server holds the
 *   testnet owner key and says so on screen.
 * - Anywhere else: only a browser that signed in by signing a challenge with the
 *   owner's wallet. Demo mode is never honoured for a request that came from
 *   outside, so putting the app on a public address does not hand it over.
 */
export const SESSION_COOKIE = "arche_session";

const shared = globalThis as unknown as { archeSessions?: Sessions };
/** Kept in the database, so that an update or a restart does not sign anyone out. */
export const sessions = (): Sessions => (shared.archeSessions ??= new Sessions(store()));

/** True if the request was addressed to this machine itself. */
export const isLocal = (request: Request): boolean => isLocalHost(request.headers.get("host"));

export const sessionSecret = (request: Request): string | undefined => cookieValue(request.headers.get("cookie"), SESSION_COOKIE);

export const hasSession = (request: Request): boolean => {
  const secret = sessionSecret(request);
  if (!sessions().valid(secret, Date.now())) return false;
  // A session for an account that has been deleted is no session: it must not fall through to the app's own account.
  const account = sessions().account(secret, Date.now());
  return !account || store().account(account) !== undefined;
};

/** Demo mode, for a request that came to this machine. */
export const demoAllowed = (current: Deployment, request: Request): boolean =>
  demoModeAvailable(current) && isLocal(request);

/**
 * The owner of the app's own account: demo mode on this machine, or a wallet
 * sign-in. A person signed in with a passkey owns their own account, not this one.
 */
export const ownerAuthorized = (current: Deployment, request: Request): boolean =>
  demoAllowed(current, request) || (hasSession(request) && !sessions().account(sessionSecret(request), Date.now()));

/** The cookie that holds a session: HttpOnly and same-site, and Secure on an https address. */
export const sessionCookie = (value: string, seconds: number): string =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${publicUrl().startsWith("https:") ? "; Secure" : ""}`;

/** The account of the person signed in with a passkey, if that is who this is. */
export function passkeyAccount(request: Request): AccountRecord | undefined {
  const id = sessions().account(sessionSecret(request), Date.now());
  return id ? store().account(id) : undefined;
}

/** The passkey this session signed in with: the one that approves its owner actions. */
export function passkeySigner(request: Request): SignerRecord | undefined {
  const account = passkeyAccount(request);
  if (!account) return undefined;
  const credential = sessions().credential(sessionSecret(request), Date.now());
  const signers = store().signersOf(account.id);
  return (credential && signers.find((signer) => signer.credentialId === credential)) || signers.find((signer) => signer.ruleId === 0) || signers[0];
}

/**
 * The contracts are shared by everyone; the account is one person's. A passkey
 * account has no Stellar owner account, so the sponsor stands in as the address
 * reads are made from.
 */
export function deploymentForAccount(base: Deployment, account: AccountRecord): Deployment {
  const sponsor = sponsorKey();
  if (!sponsor) return base;
  return {
    ...base,
    contracts: {
      ...base.contracts,
      account: { ...base.contracts.account, id: account.id, owner: sponsor.publicKey(), ledger: account.ledger, fundingTx: "" },
    },
  };
}

/** The account a request is about: the signed-in person's own, or the app's own for anyone else. */
export function deploymentFor(base: Deployment, request: Request): Deployment {
  const account = passkeyAccount(request);
  return account ? deploymentForAccount(base, account) : base;
}

/** The account whose assistants this request may connect: the person's own, or the app's if it is the app's owner. */
export function consenter(current: Deployment, request: Request): string | undefined {
  const person = passkeyAccount(request);
  if (person) return person.id;
  return ownerAuthorized(current, request) ? current.contracts.account.id : undefined;
}
