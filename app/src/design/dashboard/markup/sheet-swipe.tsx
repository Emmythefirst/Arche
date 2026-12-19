"use client";

/**
 * On a phone, windows rise from the bottom as sheets. This lets a finger pull one back down: drag from the top of
 * the sheet (its handle and title) and let go past a short distance, or flick it, and it closes. Any shorter and it
 * springs back. It works for every sheet by finding how that sheet already closes: its Close button, its Cancel
 * button, or a tap on the dimmed page around it.
 */
import { useEffect } from "react";

/** How far from the top of a sheet a drag may start, so scrolling its content is never mistaken for closing it. */
const GRAB = 76;
/** How far to pull it, in pixels, before letting go closes it. */
const FAR = 110;
/** How fast a flick (pixels per millisecond) closes it, once it has moved a little. */
const FAST = 0.6;

const phone = () => window.matchMedia("(max-width: 640px)").matches;

/** Closes a sheet the way its own buttons would. */
function close(modal: HTMLElement) {
  const own = modal.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
  if (own) return own.click();
  const cancel = [...modal.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.textContent?.trim() === "Cancel");
  if (cancel) return cancel.click();
  const scrim = modal.parentElement;
  scrim?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  scrim?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

export function SheetSwipe() {
  useEffect(() => {
    let sheet: HTMLElement | null = null;
    let from = 0;
    let moved = 0;
    let began = 0;
    let dragging = false;

    const down = (event: TouchEvent) => {
      sheet = null;
      if (!phone() || event.touches.length !== 1) return;
      const modal = (event.target as HTMLElement).closest<HTMLElement>(".scrim:not(.cmdk) > .modal");
      const touch = event.touches[0];
      if (!modal || !touch) return;
      if (touch.clientY - modal.getBoundingClientRect().top > GRAB) return;
      sheet = modal;
      from = touch.clientY;
      moved = 0;
      began = event.timeStamp;
      dragging = false;
    };

    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!sheet || !touch) return;
      moved = Math.max(0, touch.clientY - from);
      if (moved > 4) dragging = true;
      if (!dragging) return;
      // The page behind must not scroll or refresh while a sheet is being pulled.
      event.preventDefault();
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${moved}px)`;
    };

    const up = (event: TouchEvent) => {
      const modal = sheet;
      sheet = null;
      if (!modal || !dragging) return;
      dragging = false;
      const speed = moved / Math.max(1, event.timeStamp - began);
      modal.style.transition = "transform 220ms cubic-bezier(.23,1,.32,1)";
      if (moved > FAR || (speed > FAST && moved > 40)) {
        modal.style.transform = "translateY(105%)";
        window.setTimeout(() => {
          close(modal);
          // If it did not go (a sheet that is busy), put it back.
          window.setTimeout(() => {
            if (modal.isConnected) modal.style.transform = "";
          }, 300);
        }, 180);
      } else {
        modal.style.transform = "";
        window.setTimeout(() => {
          modal.style.transition = "";
        }, 240);
      }
    };

    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, []);
  return null;
}
