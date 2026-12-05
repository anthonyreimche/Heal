// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Registers the Develop "Heal" panel, its canvas tool and the stage that draws
// the spots. It was core's built-in `core.retouch` until Safelight 3.2.0 and
// keeps that panel id, so saved layouts keep it where it was.

import { HealPanel } from "./HealPanel";
import { initRuntime } from "./rt";
import type { SafelightAPI } from "./safelight";
import { setHealSourceImage } from "./heal-source";
import { NEW_SOURCE_ACTION, newSource } from "./new-source";
import { FILL_OWNER_TEXTURE, type Line, STAGE_ID, healStage } from "./stages";
import { resetHealTool, setHealTool } from "./state";
import { refillStale, setFillImage, setFillRunner } from "./fills";
import { ownerTexture } from "./fill-data";
import { localRunner, workerRunner } from "./fill-runner";
import { healCss } from "./styles";

export const PANEL_ID = "core.retouch";
export const STYLESHEET_ID = "safelight.heal.styles";

/** The release line: this release's major version (vite.config.ts). */
export const LINE = __SAFELIGHT_LINE__ as Line;

let stop: (() => void)[] = [];

// The search image, to this window's source search and the fill runner's.
function showSourcePixels(p: { data: Uint8ClampedArray; width: number; height: number }): void {
  setHealSourceImage(p.data, p.width, p.height);
  setFillImage(p.data, p.width, p.height);
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  resetHealTool();
  host.registerStylesheet({ id: STYLESHEET_ID, css: healCss(host.ui.tokens) });
  host.registerProcessingStage(healStage(LINE));
  // Each photo's frames draw its own owner key, so a fill draws only on the
  // photo it was worked out for.
  if (LINE === 3) host.setStageTextureProvider(STAGE_ID, FILL_OWNER_TEXTURE, async (photo) => ownerTexture(photo));
  host.registerPanel({
    id: PANEL_ID,
    title: "Heal",
    component: HealPanel,
    defaultDock: { module: "develop", direction: "left", order: 1, width: 240, height: 160 },
    modules: ["develop"],
    onReset: () => {
      setHealTool({ selectedSpotId: null });
      void host.stores.useDevelopStore.getState().resetParams(["retouch"], "Reset Heal");
    },
  });
  host.registerKeybinding({ id: NEW_SOURCE_ACTION, label: "New heal source", category: "Develop", defaultCombo: "/", handler: newSource });
  for (const s of stop) s();
  // The source search reads the open photo's pixels, which core hands over
  // once the photo has a frame and again for each new one.
  setFillRunner(typeof Worker === "function" ? workerRunner() : localRunner());
  const searched = host.develop.sourcePixels();
  if (searched) showSourcePixels(searched);
  stop = [
    host.develop.onSourcePixels(showSourcePixels),
    host.stores.useDevelopStore.subscribe((s, prev) => {
      if (s.history !== prev.history || s.historyIndex !== prev.historyIndex || s.photoId !== prev.photoId) refillStale();
      if (s.photoId === prev.photoId) return;
      // Another photo: its spots aren't the ones selected, and the tool is let go.
      setHealTool({ selectedSpotId: null });
      host.develop.setCanvasTool(null);
    }),
  ];
}

export function deactivate(): void {
  for (const s of stop) s();
  stop = [];
  setFillRunner(localRunner());
  resetHealTool();
}
