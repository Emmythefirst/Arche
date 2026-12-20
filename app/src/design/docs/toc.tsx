"use client";

/** The docs' contents list. The section being read is marked, and on a phone the list folds away after a choice. */
import { useEffect, useRef, useState } from "react";

export interface Group {
  title: string;
  links: { id: string; label: string }[];
}

/** A section counts as being read once its top is within this many pixels of the top of the screen. */
const READING = 140;

export function Toc({ groups }: { groups: Group[] }) {
  const [current, setCurrent] = useState(groups[0]!.links[0]!.id);
  const [open, setOpen] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    const ids = groups.flatMap((group) => group.links.map((link) => link.id));
    const read = () => {
      frame.current = 0;
      // The last sections may be too short ever to reach the top: at the end of the page the last one counts.
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= READING);
      setCurrent(atEnd ? ids.at(-1)! : (passed.at(-1) ?? ids[0]!));
    };
    const onScroll = () => {
      frame.current ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame.current);
    };
  }, [groups]);

  const label = groups.flatMap((group) => group.links).find((link) => link.id === current)?.label;

  return (
    <nav className={`toc${open ? " open" : ""}`} aria-label="Contents">
      <button type="button" className="toc-b" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{label}</span>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>
      <div className="toc-l">
        {groups.map((group) => (
          <div key={group.title}>
            <p>{group.title}</p>
            {group.links.map((link) => (
              <a key={link.id} href={`#${link.id}`} className={link.id === current ? "on" : ""} aria-current={link.id === current || undefined} onClick={() => setOpen(false)}>
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
