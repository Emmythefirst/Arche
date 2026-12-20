/** Whether this browser has signed in to Arche before, so the landing page can say "Open the app" instead of "Get started". */
const MEMBER = "arche.member";
const WALLET = "arche.useWallet";

export const markMember = (): void => {
  try {
    localStorage.setItem(MEMBER, "1");
  } catch {
    // Storage is blocked: the landing page just keeps saying "Get started".
  }
};

export const isMember = (): boolean => {
  try {
    return localStorage.getItem(MEMBER) !== null || localStorage.getItem(WALLET) !== null;
  } catch {
    return false;
  }
};

/** After an account is deleted, this browser is a newcomer's again. */
export const forgetMember = (): void => {
  try {
    localStorage.removeItem(MEMBER);
  } catch {
    // Storage is blocked: there was nothing to forget.
  }
};
