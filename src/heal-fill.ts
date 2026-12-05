// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Fill a spot from its surroundings, for a spot no single shifted copy suits
// (a peak under the edge of a spot in the sky, a stroke along a shore lined
// with birds). The spot is completed from patches of the photo round it
// (fill-completion); each pixel of the spot then copies from where its own
// patch was found, so every part of the spot can come from another place.
// A pixel's offset is the copy's, not the pixels': the stage draws the photo
// itself at full size from them, so the detail is the photo's own. Where the
// spot shows the photo as it was (its feather, the band round it) a pixel
// finds itself, so the copy fades into the photo seamlessly. A coarse colour
// shift, blended between cells, takes the copy to the completed photo's tone.
//
// The search runs on the heal search image (heal-source's pyramid), on the
// finest level where the spot's map covers at most FILL_AREA_PX pixels.

import { completeHole } from "./fill-completion";
import { searchPyramids } from "./heal-source";
import { rasterizeRegion, regionEscape } from "./heal-region";
import type { HealRegion, RegionRaster, RowRuns } from "./heal-region";
import type { LevelPixels } from "./heal-pyramid";

/** The largest colour shift a fill takes, either way (encoded 0..1). */
export const FILL_SHADE_RANGE = 0.25;
/** A shade cell's side, in map pixels. */
export const FILL_SHADE_CELL = 4;

// The map covers at most this many pixels of the level searched.
const FILL_AREA_PX = 160 * 160;
// Sources may lie this far past the spot's escape, in map pixels.
const WINDOW_MARGIN_PX = 24;
// Shading passes that carry the shade of cells round the blemish across it.
const SHADE_PASSES = 64;

/** A spot filled from several places: per pixel of a map laid over the spot,
 *  on the level searched, where it copies from; and a coarse colour shift. */
export interface HealFill {
  /** The size of the level searched: map and offsets are in its pixels. */
  levelW: number;
  levelH: number;
  /** The map's first pixel, level pixels (pixel centres at integers). */
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
  /** Per map pixel, row by row, its copy's offset: x then y, level pixels. */
  offsets: Int16Array;
  /** Per shade cell (FILL_SHADE_CELL map pixels square), row by row, the
   *  colour shift r, g, b (encoded 0..1) that takes the copy to the photo. */
  shadeCols: number;
  shadeRows: number;
  shades: Float32Array;
  /** The completion's seed: another gives another fill (New source). */
  seed: number;
  /** What its seams cost when it was found (fillSeams): lower is cleaner.
   *  Not stored; a fill read back from a spot has 0. */
  cost: number;
}

export interface FillOptions {
  seed?: number;
}

/** The completion's seeds a spot's fill is chosen from. */
export const FILL_SEEDS = 4;

/** `region`'s fills from every seed, the cheapest seams first (fillSeams):
 *  the first is the one a spot takes, and New source steps through the rest. */
export function rankedFills(region: HealRegion): HealFill[] {
  const fills: HealFill[] = [];
  for (let seed = 0; seed < FILL_SEEDS; seed++) {
    const fill = findHealFill(region, { seed });
    if (fill) fills.push(fill);
  }
  return fills.sort((a, b) => a.cost - b.cost || a.seed - b.seed);
}

const clampIndex = (i: number, n: number) => Math.min(n - 1, Math.max(0, i));

/** Where (u, v) falls on the map, from its first pixel, in map pixels. */
const mapAt = (fill: HealFill, u: number, v: number) => ({
  x: u * fill.levelW - 0.5 - fill.mapX,
  y: v * fill.levelH - 0.5 - fill.mapY,
});

/** The copies a fill blends at (u, v): offsets in source UV and weights that
 *  add up to one, from the four map pixels about it (bilinear), a place two of
 *  them share taken once. The stage draws the same. */
export function fillTaps(fill: HealFill, u: number, v: number): { x: number; y: number; weight: number }[] {
  const p = mapAt(fill, u, v);
  const ix = Math.floor(p.x);
  const iy = Math.floor(p.y);
  const fx = p.x - ix;
  const fy = p.y - iy;
  const corners: [number, number, number][] = [
    [ix, iy, (1 - fx) * (1 - fy)],
    [ix + 1, iy, fx * (1 - fy)],
    [ix, iy + 1, (1 - fx) * fy],
    [ix + 1, iy + 1, fx * fy],
  ];
  const out: { x: number; y: number; weight: number }[] = [];
  const seen: number[] = [];
  for (const [cx, cy, weight] of corners) {
    if (weight <= 0) continue;
    const i = (clampIndex(cy, fill.mapH) * fill.mapW + clampIndex(cx, fill.mapW)) * 2;
    const tx = fill.offsets[i];
    const ty = fill.offsets[i + 1];
    const key = tx * 65536 + ty;
    const at = seen.indexOf(key);
    if (at >= 0) {
      out[at].weight += weight;
      continue;
    }
    seen.push(key);
    out.push({ x: tx / fill.levelW, y: ty / fill.levelH, weight });
  }
  return out;
}

/** The colour shift (encoded 0..1) a fill adds at (u, v): its shade cells
 *  blended bilinearly between their centres. The stage draws the same. */
export function fillShade(fill: HealFill, u: number, v: number): [number, number, number] {
  const p = mapAt(fill, u, v);
  const gx = (p.x - (FILL_SHADE_CELL - 1) / 2) / FILL_SHADE_CELL;
  const gy = (p.y - (FILL_SHADE_CELL - 1) / 2) / FILL_SHADE_CELL;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const out: [number, number, number] = [0, 0, 0];
  const corners: [number, number, number][] = [
    [ix, iy, (1 - fx) * (1 - fy)],
    [ix + 1, iy, fx * (1 - fy)],
    [ix, iy + 1, (1 - fx) * fy],
    [ix + 1, iy + 1, fx * fy],
  ];
  for (const [cx, cy, w] of corners) {
    const i = (clampIndex(cy, fill.shadeRows) * fill.shadeCols + clampIndex(cx, fill.shadeCols)) * 3;
    for (let ch = 0; ch < 3; ch++) out[ch] += w * fill.shades[i + ch];
  }
  return out;
}

// ---- The search ------------------------------------------------------------

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A fill for `region` from the open photo, or null when there is none: no
 *  photo yet, or nowhere in reach to copy the spot from. */
export function findHealFill(region: HealRegion, options: FillOptions = {}): HealFill | null {
  const pyramids = searchPyramids();
  if (!pyramids) return null;
  const level = levelFor(region, pyramids.levelled.widths, pyramids.levelled.heights);
  const w = pyramids.levelled.widths[level];
  const h = pyramids.levelled.heights[level];
  const rr = rasterizeRegion(region, w, h);
  const map = drawnBox(region, w, h);
  if (!rr || !map) return null;
  const drawn = drawnTest(region, rr, w, h);
  const window = Math.ceil(regionEscape(region, w / h) * h + WINDOW_MARGIN_PX);
  const crop: Box = {
    x0: Math.max(0, map.x0 - window),
    y0: Math.max(0, map.y0 - window),
    x1: Math.min(w - 1, map.x1 + window),
    y1: Math.min(h - 1, map.y1 + window),
  };
  const cw = crop.x1 - crop.x0 + 1;
  const ch = crop.y1 - crop.y0 + 1;
  const raw = pyramids.raw.pixels(level);
  // Core's pixels square-rooted: the root lifts a RAW's dim shadows apart,
  // where the levelled copy the source search reads would spread a narrow
  // band of tones (grainy rock) over the whole range.
  const rgb = new Float32Array(cw * ch * 3);
  const hole = new Uint8Array(cw * ch);
  const place = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const gx = crop.x0 + x;
      const gy = crop.y0 + y;
      const o = y * cw + x;
      const si = (gy * raw.w + gx) * raw.stride;
      for (let c = 0; c < 3; c++) rgb[o * 3 + c] = 255 * Math.sqrt(raw.data[si + c] / 255);
      hole[o] = rr.distToInterior(gx, gy) === 0 ? 1 : 0;
      place[o] = gx >= map.x0 && gx <= map.x1 && gy >= map.y0 && gy <= map.y1 ? 1 : 0;
    }
  }
  const seed = options.seed ?? 0;
  const done = completeHole({ w: cw, h: ch, rgb, hole, place }, seed);

  const mapW = map.x1 - map.x0 + 1;
  const mapH = map.y1 - map.y0 + 1;
  const offsets = new Int16Array(mapW * mapH * 2);
  const found = new Uint8Array(mapW * mapH);
  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      const cx = map.x0 - crop.x0 + x;
      const cy = map.y0 - crop.y0 + y;
      const o = cy * cw + cx;
      if (done.source[2 * o] < 0) continue;
      const i = y * mapW + x;
      offsets[2 * i] = done.source[2 * o] - cx;
      offsets[2 * i + 1] = done.source[2 * o + 1] - cy;
      found[i] = 1;
    }
  }
  if (!spreadFound(offsets, found, mapW, mapH)) return null;

  const shadeCols = Math.ceil(mapW / FILL_SHADE_CELL);
  const shadeRows = Math.ceil(mapH / FILL_SHADE_CELL);
  const fill: HealFill = {
    levelW: w,
    levelH: h,
    mapX: map.x0,
    mapY: map.y0,
    mapW,
    mapH,
    offsets,
    shadeCols,
    shadeRows,
    shades: new Float32Array(shadeCols * shadeRows * 3),
    seed,
    cost: 0,
  };
  shade(fill, done.image, crop, cw, raw, drawn);
  fill.cost = fillSeams(fill, rgb, crop, cw, drawn);
  return fill;
}

// How visible a fill's seams are: wherever two neighbouring drawn pixels copy
// from different places, how unlike each other the two copies are at both
// pixels (squared, square-rooted RGB), a mean per drawn pixel. A fill that
// carries on what lies round the spot has few seams and quiet ones; one that
// brings in a block of something else pays round its whole edge.
function fillSeams(fill: HealFill, rgb: Float32Array, crop: Box, cw: number, drawn: (x: number, y: number) => boolean): number {
  const ch = rgb.length / 3 / cw;
  const at = (gx: number, gy: number, i: number) => {
    const x = Math.min(cw - 1, Math.max(0, gx + fill.offsets[i] - crop.x0));
    const y = Math.min(ch - 1, Math.max(0, gy + fill.offsets[i + 1] - crop.y0));
    return (y * cw + x) * 3;
  };
  let sum = 0;
  let n = 0;
  for (let y = 0; y < fill.mapH; y++) {
    for (let x = 0; x < fill.mapW; x++) {
      const gx = fill.mapX + x;
      const gy = fill.mapY + y;
      if (!drawn(gx, gy)) continue;
      n++;
      const p = (y * fill.mapW + x) * 2;
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        if (x + dx >= fill.mapW || y + dy >= fill.mapH || !drawn(gx + dx, gy + dy)) continue;
        const q = ((y + dy) * fill.mapW + x + dx) * 2;
        if (fill.offsets[p] === fill.offsets[q] && fill.offsets[p + 1] === fill.offsets[q + 1]) continue;
        for (const [sx, sy] of [[gx, gy], [gx + dx, gy + dy]] as const) {
          const a = at(sx, sy, p);
          const b = at(sx, sy, q);
          for (let c = 0; c < 3; c++) sum += (rgb[a + c] - rgb[b + c]) ** 2;
        }
      }
    }
  }
  return n === 0 ? 0 : sum / n;
}

// The finest level whose map of the spot covers at most FILL_AREA_PX pixels.
function levelFor(region: HealRegion, widths: number[], heights: number[]): number {
  for (let i = 0; i < heights.length; i++) {
    const box = drawnBox(region, widths[i], heights[i]);
    if (box && (box.x1 - box.x0 + 1) * (box.y1 - box.y0 + 1) <= FILL_AREA_PX) return i;
  }
  return heights.length - 1;
}

// The level pixels the stage draws the spot over, and one more all round for
// the bilinear lookup, clipped to the frame.
function drawnBox(region: HealRegion, w: number, h: number): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const disc = (cx: number, cy: number, r: number) => {
    x0 = Math.min(x0, (cx - (r * h) / w) * w - 0.5);
    x1 = Math.max(x1, (cx + (r * h) / w) * w - 0.5);
    y0 = Math.min(y0, (cy - r) * h - 0.5);
    y1 = Math.max(y1, (cy + r) * h - 0.5);
  };
  if (region.kind === "circle") disc(region.x, region.y, region.radius * (1 + region.feather));
  else for (const d of region.dabs) if (!d.erase) disc(d.x, d.y, d.radius);
  if (!Number.isFinite(x0)) return null;
  const box = {
    x0: Math.max(0, Math.floor(x0) - 1),
    y0: Math.max(0, Math.floor(y0) - 1),
    x1: Math.min(w - 1, Math.ceil(x1) + 1),
    y1: Math.min(h - 1, Math.ceil(y1) + 1),
  };
  return box.x1 < box.x0 || box.y1 < box.y0 ? null : box;
}

function inRuns(runs: RowRuns, x: number, y: number): boolean {
  const row = y - runs.y0;
  if (row < 0 || row >= runs.h) return false;
  for (let i = runs.start[row]; i < runs.start[row + 1]; i += 2) {
    if (x >= runs.xs[i] && x <= runs.xs[i + 1]) return true;
  }
  return false;
}

// Is level pixel (x, y) one the stage draws the spot over?
function drawnTest(region: HealRegion, rr: RegionRaster, w: number, h: number): (x: number, y: number) => boolean {
  if (region.kind === "circle") {
    const cx = region.x * w - 0.5;
    const cy = region.y * h - 0.5;
    const reach = region.radius * h * (1 + region.feather) + 1;
    return (x, y) => Math.hypot(x - cx, y - cy) <= reach;
  }
  return (x, y) => inRuns(rr.copiedRuns, x, y);
}

// Map pixels nothing placed take a placed neighbour's offset; false when
// nothing was placed at all.
function spreadFound(offsets: Int16Array, found: Uint8Array, w: number, h: number): boolean {
  const queue: number[] = [];
  found.forEach((f, i) => {
    if (f === 1) queue.push(i);
  });
  if (queue.length === 0) return false;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const x = i % w;
    const y = Math.floor(i / w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || found[ny * w + nx]) continue;
      const n = ny * w + nx;
      offsets[2 * n] = offsets[2 * i];
      offsets[2 * n + 1] = offsets[2 * i + 1];
      found[n] = 1;
      queue.push(n);
    }
  }
  return true;
}

// Each shade cell's shift: the mean colour difference (encoded 0..1, core's
// pixels) between the completed photo and the copy over the cell's drawn
// pixels. Cells drawing nothing take their neighbours' mean, settled.
function shade(
  fill: HealFill,
  completed: Float32Array,
  crop: Box,
  cw: number,
  raw: LevelPixels,
  drawn: (x: number, y: number) => boolean,
): void {
  const { shadeCols: cols, shadeRows: rows, shades } = fill;
  const anchored = new Uint8Array(cols * rows);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const sum = [0, 0, 0];
      let n = 0;
      for (let y = cy * FILL_SHADE_CELL; y < Math.min(fill.mapH, (cy + 1) * FILL_SHADE_CELL); y++) {
        for (let x = cx * FILL_SHADE_CELL; x < Math.min(fill.mapW, (cx + 1) * FILL_SHADE_CELL); x++) {
          const gx = fill.mapX + x;
          const gy = fill.mapY + y;
          if (!drawn(gx, gy)) continue;
          const i = (y * fill.mapW + x) * 2;
          const t = ((gy - crop.y0) * cw + (gx - crop.x0)) * 3;
          const s = ((gy + fill.offsets[i + 1]) * raw.w + gx + fill.offsets[i]) * raw.stride;
          for (let c = 0; c < 3; c++) sum[c] += (completed[t + c] * completed[t + c]) / 255 - raw.data[s + c];
          n++;
        }
      }
      if (n === 0) continue;
      anchored[cy * cols + cx] = 1;
      for (let c = 0; c < 3; c++) shades[(cy * cols + cx) * 3 + c] = sum[c] / n / 255;
    }
  }
  for (let pass = 0; pass < SHADE_PASSES; pass++) {
    for (let i = 0; i < cols * rows; i++) {
      if (anchored[i]) continue;
      const x = i % cols;
      const y = Math.floor(i / cols);
      const acc = [0, 0, 0];
      let n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        for (let c = 0; c < 3; c++) acc[c] += shades[(ny * cols + nx) * 3 + c];
        n++;
      }
      for (let c = 0; c < 3; c++) shades[i * 3 + c] = acc[c] / n;
    }
  }
  for (let i = 0; i < shades.length; i++) shades[i] = Math.max(-FILL_SHADE_RANGE, Math.min(FILL_SHADE_RANGE, shades[i]));
}
