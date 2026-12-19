/** The owner app's screens, and the address each one has. */
export type Screen = "overview" | "mandates" | "activity" | "approvals" | "agents" | "dryrun" | "money" | "settings" | "security";

export const SCREEN_PATHS: Record<Screen, string> = {
  overview: "/app",
  mandates: "/app/mandates",
  activity: "/app/activity",
  approvals: "/app/approvals",
  agents: "/app/agents",
  dryrun: "/app/dry-run",
  money: "/app/money",
  settings: "/app/settings",
  security: "/app/security",
};

/** The screen at an address, if there is one. */
export function screenAt(pathname: string): Screen | undefined {
  const path = pathname.replace(/\/+$/, "") || "/";
  return (Object.keys(SCREEN_PATHS) as Screen[]).find((screen) => SCREEN_PATHS[screen] === path);
}
