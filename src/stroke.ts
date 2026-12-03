// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// A brush stroke resized after it was painted. Its dabs were laid a quarter of
// the old radius apart, so a smaller radius can leave them standing apart as
// beads; dabs go in between wherever that happens.

import type { BrushDab } from "./safelight";

// Neighbouring dabs farther apart than this much of the radius get dabs laid
// between them, every STEP of it.
const GAP = 0.5;
const STEP = 0.25;

/** `dabs` at `radius` (image-height units), filled in where they'd stand apart.
 *  `aspect` is the photo's width over its height. */
export function resizeDabs(dabs: readonly BrushDab[], radius: number, aspect: number): BrushDab[] {
  const out: BrushDab[] = [];
  dabs.forEach((d, i) => {
    const prev = i > 0 ? dabs[i - 1] : null;
    if (prev && !d.strokeStart && prev.erase === d.erase) {
      const gap = Math.hypot((d.x - prev.x) * aspect, d.y - prev.y);
      if (gap > GAP * radius) {
        // Less a hair, so a gap of exactly whole steps isn't split once more.
        const n = Math.ceil(gap / (STEP * radius) - 1e-9);
        for (let k = 1; k < n; k++) {
          const t = k / n;
          const fill: BrushDab = { ...prev, radius, x: prev.x + (d.x - prev.x) * t, y: prev.y + (d.y - prev.y) * t };
          delete fill.strokeStart;
          out.push(fill);
        }
      }
    }
    out.push({ ...d, radius });
  });
  return out;
}
