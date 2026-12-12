// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// "New source": the selected spot takes the next of the sources the search
// offers it (findHealSources), and after the last comes back to the first. The
// way out where the first pick copies something the spot's surroundings lack.
// A filled spot takes the next of its fills, cheapest seams first.

import { api } from "./rt";
import type { RetouchSpot } from "./safelight";
import { findHealSources } from "./heal-source";
import type { HealSource } from "./heal-source";
import { regionAnchor, spotRegion } from "./heal-region";
import { selectedSpot, updateSpot } from "./state";
import { fillOf, fillSpot } from "./fills";

export const NEW_SOURCE_ACTION = "safelight.heal.new-source";

// Sources a spot steps through before it comes back to the first.
const SOURCES = 8;
// A source placed from a search, read back from the spot, is the same to this
// much (UV): the search's own results lie a level pixel or more apart.
const SAME = 1e-6;

/** What spot `s` takes to copy from `found`: the search answers for the
 *  region's anchor, and the spot keeps its own. */
export function placeSource(s: RetouchSpot, found: HealSource): Partial<RetouchSpot> {
  const anchor = regionAnchor(spotRegion(s));
  return {
    srcX: s.dstX + (found.x - anchor.x),
    srcY: s.dstY + (found.y - anchor.y),
    angle: found.angle,
    scale: found.scale,
    recolorR: found.r,
    recolorG: found.g,
    recolorB: found.b,
  };
}

// The search for one spot, kept while the spot covers the same pixels, so a
// run of presses searches once. A new photo is a new search.
let searched: { key: string; image: unknown; sources: HealSource[] } | null = null;

function sourcesFor(s: RetouchSpot): HealSource[] {
  const region = spotRegion(s);
  const key = JSON.stringify([region, s.mode]);
  const image = api.develop.sourcePixels();
  if (searched?.key !== key || searched.image !== image) {
    searched = { key, image, sources: findHealSources(region, s.mode, SOURCES) };
  }
  return searched.sources;
}

/** Move the selected spot to its next source, as one step. Nothing happens
 *  outside Develop or with no spot selected. */
export function newSource(): void {
  const s = selectedSpot();
  if (!s || api.stores.useUIStore.getState().activeModule !== "develop") return;
  const fill = fillOf(s);
  if (fill) {
    // The next of the spot's fills in cost order; past the last, the first.
    void fillSpot(s, "New Source", fill);
    return;
  }
  const placed = sourcesFor(s).map((found) => placeSource(s, found));
  const now = placed.findIndex((p) => Math.abs((p.srcX ?? 0) - s.srcX) < SAME && Math.abs((p.srcY ?? 0) - s.srcY) < SAME);
  if (placed.length === 0 || (placed.length === 1 && now === 0)) {
    api.ui.notify({ message: api.i18n.t("No other source fits this spot."), tone: "info" });
    return;
  }
  updateSpot(s.id, placed[(now + 1) % placed.length]);
  void api.stores.useDevelopStore.getState().commitEdit("New Source");
}
