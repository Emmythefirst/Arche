"use client";

/**
 * A dropdown that looks like the rest of the app, in place of the browser's own list: a pill that shows the
 * choice, and a menu under it with a tick on the current one. It works from the keyboard (arrows, Enter,
 * Escape) and reports a choice the way a form field does, so it can stand in for a native select.
 */
import { useEffect, useId, useRef, useState } from "react";
import { AgentLogo } from "./agent-logo";

export interface Option {
  value: string | number;
  label: string;
  disabled?: boolean;
  /** An assistant: its name is followed by its logo, and `rest` is the text after it. */
  mark?: { name: string; rest: string };
}

const shown = (option: Option) =>
  option.mark ? (
    <>
      <AgentLogo name={option.mark.name} size={16} withName />
      {option.mark.rest}
    </>
  ) : (
    option.label
  );

interface Props {
  value: string | number;
  options: Option[];
  onChange: (event: { target: { value: string } }) => void;
  label: string;
  /** The pill's width follows its text rather than filling the row. */
  auto?: boolean;
  id?: string;
}

export function Select({ value, options, onChange, label, auto, id }: Props) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useId();
  const chosen = options.find((option) => String(option.value) === String(value)) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const show = () => {
    setAt(Math.max(0, options.findIndex((option) => String(option.value) === String(value))));
    setOpen(true);
  };
  const pick = (option: Option | undefined) => {
    if (!option || option.disabled) return;
    setOpen(false);
    onChange({ target: { value: String(option.value) } });
  };
  const step = (by: number) => {
    // Skips what cannot be chosen.
    for (let tries = 1; tries <= options.length; tries++) {
      const next = (at + by * tries + options.length * tries) % options.length;
      if (!options[next]?.disabled) return setAt(next);
    }
  };
  const key = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show();
      else step(event.key === "ArrowDown" ? 1 : -1);
    } else if ((event.key === "Enter" || event.key === " ") && open) {
      event.preventDefault();
      pick(options[at]);
    }
  };

  return (
    <div ref={root} className={`sel${auto ? " auto" : ""}`} onKeyDown={key}>
      <button
        type="button"
        id={id}
        className="sel-b"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={list}
        aria-label={`${label}: ${chosen?.label ?? ""}`}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span>{chosen ? shown(chosen) : ""}</span>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 8 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <ul id={list} className="sel-m" role="listbox" aria-label={label}>
          {options.map((option, index) => (
            <li
              key={String(option.value)}
              role="option"
              aria-selected={String(option.value) === String(value)}
              aria-disabled={option.disabled}
              className={`sel-o${String(option.value) === String(value) ? " on" : ""}${index === at ? " at" : ""}${option.disabled ? " off" : ""}`}
              onMouseEnter={() => !option.disabled && setAt(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              <span>{shown(option)}</span>
              {String(option.value) === String(value) && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8.500l3.200 3L13 4.500" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
