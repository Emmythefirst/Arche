"use client";

import { useState } from "react";
import { useAction } from "./use-action";

interface Props {
  label: string;
  type: string;
  params: Record<string, unknown>;
  tone?: "stop" | "plain" | "primary";
  /** Asked before acting, for changes that matter. */
  confirm?: string;
}

export function ActionButton({ label, type, params, tone = "plain", confirm }: Props) {
  const { run, busy, problem } = useAction();
  const [asking, setAsking] = useState(false);
  const act = () => {
    setAsking(false);
    void run(type, params);
  };

  return (
    <div className="action">
      {asking ? (
        <div className="confirm" role="group" aria-label={label}>
          <p>{confirm}</p>
          <button className={`button ${tone}`} onClick={act}>
            {label}
          </button>
          <button className="button plain" onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button className={`button ${tone}`} disabled={busy !== ""} onClick={confirm ? () => setAsking(true) : act}>
          {busy || label}
        </button>
      )}
      {problem && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
