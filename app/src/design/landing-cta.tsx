"use client";

/**
 * The landing page's way into the app. Someone new is invited to get started (the app then
 * asks them to make an account or connect a wallet); someone who has signed in before is
 * offered the app itself. It says "Get started" until it knows, so a newcomer never sees "Open".
 */
import { useEffect, useState, type CSSProperties } from "react";
import { isMember, markMember } from "@/lib/member";

export function AppLink({ className, style }: { className?: string; style?: CSSProperties }) {
  const [member, setMember] = useState(false);
  useEffect(() => {
    if (isMember()) {
      setMember(true);
      return;
    }
    // Signed in on this browser before this page remembered it.
    let alive = true;
    fetch("/api/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((me: { signedIn?: boolean } | null) => {
        if (alive && me?.signedIn) {
          markMember();
          setMember(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return (
    <a className={className} style={style} href="/app">
      {member ? "Open the app" : "Get started"}
    </a>
  );
}
