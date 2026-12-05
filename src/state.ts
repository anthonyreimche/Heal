// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The heal tool's view state, never part of the edit: the settings a new spot
// takes, the spot being edited, and whether a Size or Feather slider is being
// dragged (the canvas then shows the brush at the centre). Spots themselves
// live in the photo's params; the edits below write them there.

import { React, api } from "./rt";
import type { RetouchSpot } from "./safelight";
import { sourceAspect } from "./heal-source";
import { MAX_SPOTS } from "./stages";
import { resizeDabs } from "./stroke";

export interface HealTool {
  /** Image-height units. */
  size: number;
  /** 0 to 100. */
  feather: number;
  /** 0 to 100. */
  opacity: number;
  /** What a new spot does: heal or clone from one source, or fill from
   *  several (a heal spot with a fill; fills.ts). */
  mode: "heal" | "clone" | "fill";
  selectedSpotId: string | null;
  /** A Size or Feather slider is being dragged. */
  preview: boolean;
}

// A new spot starts from the official brush; feather and opacity are kept in
// percent, as a spot holds them.
function initial(): HealTool {
  const brush = api.develop.brush.defaults;
  return {
    size: brush.size,
    feather: Math.round(brush.feather * 100),
    opacity: Math.round(brush.opacity * 100),
    mode: "heal",
    selectedSpotId: null,
    preview: false,
  };
}

// The brush starts from the host's defaults, so the tool has no state until
// activate() calls resetHealTool().
let tool!: HealTool;
const listeners = new Set<() => void>();

export const healTool = (): HealTool => tool;

export function setHealTool(partial: Partial<HealTool>): void {
  tool = { ...tool, ...partial };
  for (const listener of listeners) listener();
}

export const resetHealTool = () => setHealTool(initial());

export const subscribeHealTool = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** React hook: the heal tool's state. */
export const useHealTool = (): HealTool => React.useSyncExternalStore(subscribeHealTool, healTool);

const spots = (): RetouchSpot[] => api.stores.useDevelopStore.getState().params.retouch;
const setSpots = (next: RetouchSpot[]) => api.stores.useDevelopStore.getState().setParam("retouch", next);

/** Add `spot` and select it; a photo holds at most MAX_SPOTS. */
export function addSpot(spot: RetouchSpot): void {
  if (spots().length >= MAX_SPOTS) return;
  setSpots([...spots(), spot]);
  setHealTool({ selectedSpotId: spot.id });
}

export function updateSpot(id: string, patch: Partial<RetouchSpot>): void {
  setSpots(spots().map((s) => (s.id === id ? { ...s, ...patch } : s)));
}

/** Remove the spot, and the selection with it. */
export function removeSpot(id: string): void {
  setSpots(spots().filter((s) => s.id !== id));
  if (tool.selectedSpotId === id) setHealTool({ selectedSpotId: null });
}

/** A spot setting the panel's sliders and the brush shortcuts set. */
export type SpotSetting = "size" | "feather" | "opacity";

/** The spot being edited, if any. */
export const selectedSpot = (): RetouchSpot | null => spots().find((s) => s.id === tool.selectedSpotId) ?? null;

/** Set `key` on the selected spot, or for new spots with none selected: size
 *  in image-height units, feather and opacity in percent, each snapped to the
 *  whole percent its slider steps by. A brush stroke's dabs take a new size
 *  and feather, since it draws from them. */
export function setSpotSetting(key: SpotSetting, value: number): void {
  const v = key === "size" ? Math.round(value * 100) / 100 : Math.round(value);
  const selected = selectedSpot();
  if (!selected) {
    setHealTool({ [key]: v });
    return;
  }
  const dabs = selected.shape === "brush" ? selected.dabs : undefined;
  if (key === "size") {
    updateSpot(selected.id, { radius: v, ...(dabs && { dabs: resizeDabs(dabs, v, sourceAspect() ?? 1) }) });
  } else if (key === "feather") {
    updateSpot(selected.id, { feather: v, ...(dabs && { dabs: dabs.map((d) => ({ ...d, feather: v / 100 })) }) });
  } else {
    updateSpot(selected.id, { opacity: v });
  }
}
