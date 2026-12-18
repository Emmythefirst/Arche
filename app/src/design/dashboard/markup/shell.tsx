// The frame around every screen: a bar across the top, the banners, and the screen in view.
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

export function Shell({ v }: { v: View }) {
  return (
    <div className="app">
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
        {v.isOv && <Home v={v} />}
        {v.isMan && (
          <>
            <div className="page-act">
              <button type="button" className="btn btn-p" onClick={v.openCreate}>
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M10 4v12M4 10h12" />
                </svg>
                New mandate
              </button>
            </div>
            <Mandates v={v} />
          </>
        )}
        {v.isAct && <Activity v={v} />}
        {v.isApp && <Approvals v={v} />}
        {v.isAg && <Agents v={v} />}
        {v.isDry && <DryRun v={v} />}
        {v.isMoney && <Money v={v} />}
        {v.isSec && <Security v={v} />}
      </main>
      <p className="foot">Testnet only. Test funds, spent at our own test services.{v.rateNote && ` ${v.rateNote}`}</p>
      {v.create && <CreateMandate v={v} />}
      {v.confirmPause && <PauseDialog v={v} />}
      {v.cmd && <CommandPalette v={v} />}
      {v.paused && <div className="pausebar" aria-hidden="true" />}
      {v.hasToast && (
        <div className="toast" role="status">
          {v.toast}
        </div>
      )}
    </div>
  );
}
