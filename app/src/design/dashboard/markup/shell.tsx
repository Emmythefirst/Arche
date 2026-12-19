// The frame around every screen: a bar across the top, the banners, and the screen in view.
import { useEffect } from "react";
import type { View } from "../view";
import { Home } from "./home";
import { Mandates } from "./mandates";
import { Activity } from "./activity";
import { Approvals } from "./approvals";
import { Agents } from "./agents";
import { DryRun } from "./dry-run";
import { Money } from "./money";
import { Security } from "./security";
import { CreateMandate } from "./create-mandate";
import { PauseDialog } from "./pause-dialog";
import { CommandPalette } from "./command-palette";
import { TopBar } from "./topbar";
import { Receive } from "./receive";
import { Settings } from "./settings";
import { SheetSwipe } from "./sheet-swipe";

export function Shell({ v }: { v: View }) {
  // The page behind the app takes the theme too, so no light edge shows when scrolling past the content.
  useEffect(() => {
    document.documentElement.style.colorScheme = v.dark ? "dark" : "light";
    document.body.style.background = v.dark ? "#0F140E" : "";
    return () => {
      document.documentElement.style.colorScheme = "";
      document.body.style.background = "";
    };
  }, [v.dark]);
  return (
    <div className={v.dark ? "app dark" : "app"}>
      {v.paused && (
        <div role="status" className="strip warn">
          <p>All spending is paused. No agent can pay until you resume.</p>
          <button type="button" className="btn btn-s" onClick={v.doResume}>
            Resume spending
          </button>
        </div>
      )}
      {v.notice && (
        <div role="status" className="strip">
          {v.notice}
        </div>
      )}
      <TopBar v={v} />
      <main className="wrap">
        {v.backTo === "settings" && !v.isSettings && (
          <button type="button" className="back" onClick={v.goSettings}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 10H4M9 5l-5 5 5 5" />
            </svg>
            Settings
          </button>
        )}
        {v.isOv && <Home v={v} />}
        {v.isMan && <Mandates v={v} />}
        {v.isAct && <Activity v={v} />}
        {v.isApp && <Approvals v={v} />}
        {v.isAg && <Agents v={v} />}
        {v.isDry && <DryRun v={v} />}
        {v.isMoney && <Money v={v} />}
        {v.isSettings && <Settings v={v} />}
        {v.isSec && <Security v={v} />}
      </main>
      <p className="foot">Testnet only. Test funds, spent at our own test services.{v.rateNote && ` ${v.rateNote}`}</p>
      {v.create && <CreateMandate v={v} />}
      {v.confirmPause && <PauseDialog v={v} />}
      {v.cmd && <CommandPalette v={v} />}
      {v.receiveOpen && <Receive v={v} />}
      <SheetSwipe />
      {v.paused && <div className="pausebar" aria-hidden="true" />}
      {v.hasToast && (
        <div className="toast" role="status">
          {v.toast}
        </div>
      )}
    </div>
  );
}
