// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// A fill (heal-fill) as its spot carries it, and as the stage reads it.
//
// Stored: plain JSON in the spot's bag, so it travels with the spot through
// undo, presets, Copy Settings and sync. The map's place is kept relative to
// the spot's anchor, so a moved spot takes its fill with it. Offsets run long
// stretches alike, so they are kept as runs (count, x, y), Int16, in base64;
// shades as Int8 steps of FILL_SHADE_RANGE / 127. A fill is stamped with what
// it was worked out for (FillStamp): it is right for that photo and that spot
// alone, and fills.ts works it out again for any other.
//
// Drawn: the photo's fills laid end to end in one RGBA16F texture,
// FILL_TEX_WIDTH texels a row, which the stage's derive hands the renderer.
// A fill's block, from its start:
//   0     mapW, mapH, levelW, levelH
//   1     shadeCols, shadeRows, then the owner key of the photo it was
//         worked out for (0, 0 for none)
//   2     the map's place from the spot's anchor (level pixels), whole parts
//         then fractions, each exact in a half float
//   3..   offsets, two map pixels a texel (x, y, x, y)
//   then  shades, one cell a texel (r, g, b)
// Every value is a whole number below 2048 or a fraction a half float keeps.
//
// The owner: each photo's frames draw the variant of the per-photo texture
// uFillOwner filed under its id (ownerTexture), whose one texel holds the
// photo's owner key. The stage draws a fill only where the two keys agree, so
// a fill pasted, synced or applied with a preset onto another photo draws as
// the spot's plain heal there, in the live view, thumbnails and exports alike,
// until it is worked out again for that photo.

import { FILL_SHADE_CELL, FILL_SHADE_RANGE } from "./heal-fill";
import type { HealFill } from "./heal-fill";
import type { StageTextureData } from "./safelight";

/** Texels a row of the fill texture. */
export const FILL_TEX_WIDTH = 1024;
/** Texels before a fill's offsets. */
export const FILL_HEAD_TEXELS = 3;

const FORMAT = 1;
const SHADE_STEPS = 127;
/** Owner keys run 1 to OWNER_KEYS, each exact in a half float. */
const OWNER_KEYS = 2047;
/** The cells a side of an image's look (imageLook). */
const LOOK_CELLS = 8;
/** The mean difference, in 8-bit levels, two looks of one photo stay within. */
const LOOK_TOLERANCE = 2;

/** Where a spot's fill is anchored: the spot's own anchor. */
export interface FillAnchor {
  dstX: number;
  dstY: number;
}

/** What a fill was worked out for. */
export interface FillStamp {
  /** The photo's id. */
  photo: string;
  /** The photo's search image as imageLook gives it. */
  look: string;
  /** What the spot covered (fills.ts coverKey). */
  cover: string;
}

/** A fill as a spot stores it. */
export interface StoredFill extends FillStamp {
  v: typeof FORMAT;
  level: [number, number];
  at: [number, number];
  size: [number, number];
  offsets: string;
  shades: string;
  seed: number;
}

const toBase64 = (bytes: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = (text: string): Uint8Array => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// FNV-1a over a string's UTF-16 units.
function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Photo `photo`'s owner key: two whole numbers, 1 to 2047. */
function ownerKey(photo: string): [number, number] {
  const h = hashText(photo);
  return [1 + (h % OWNER_KEYS), 1 + (Math.floor(h / OWNER_KEYS) % OWNER_KEYS)];
}

/** The variant of uFillOwner a frame of photo `photo` draws with. */
export function ownerTexture(photo: string): StageTextureData {
  const [a, b] = ownerKey(photo);
  return { data: Float32Array.of(a, b, 0, 1), width: 1, height: 1, format: "rgba16f", version: 1 };
}

/** A search image's look: its mean grey on an 8 × 8 grid, in base64. */
export function imageLook(data: Uint8ClampedArray, width: number, height: number): string {
  const sums = new Float64Array(LOOK_CELLS * LOOK_CELLS);
  const counts = new Float64Array(LOOK_CELLS * LOOK_CELLS);
  for (let y = 0; y < height; y += 2) {
    const row = Math.floor((y * LOOK_CELLS) / height) * LOOK_CELLS;
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      const cell = row + Math.floor((x * LOOK_CELLS) / width);
      sums[cell] += (data[i] + data[i + 1] + data[i + 2]) / 3;
      counts[cell]++;
    }
  }
  return toBase64(Uint8Array.from(sums, (sum, i) => (counts[i] > 0 ? Math.round(sum / counts[i]) : 0)));
}

/** Whether looks `a` and `b` are of one photo. */
export function sameLook(a: string, b: string): boolean {
  if (a === b) return true;
  let x: Uint8Array;
  let y: Uint8Array;
  try {
    x = fromBase64(a);
    y = fromBase64(b);
  } catch {
    return false;
  }
  if (x.length !== LOOK_CELLS * LOOK_CELLS || y.length !== x.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff += Math.abs(x[i] - y[i]);
  return diff / x.length <= LOOK_TOLERANCE;
}

// The anchor's place on the level, in its pixels (pixel centres at integers).
const anchorPx = (fill: { levelW: number; levelH: number }, a: FillAnchor) => ({
  x: a.dstX * fill.levelW - 0.5,
  y: a.dstY * fill.levelH - 0.5,
});

/** `fill`, worked out for `stamp`, as spot `anchor` stores it. */
export function encodeFill(fill: HealFill, anchor: FillAnchor, stamp: FillStamp): StoredFill {
  const runs: number[] = [];
  const n = fill.mapW * fill.mapH;
  for (let i = 0; i < n; ) {
    const tx = fill.offsets[2 * i];
    const ty = fill.offsets[2 * i + 1];
    let count = 1;
    while (i + count < n && count < 0x7fff && fill.offsets[2 * (i + count)] === tx && fill.offsets[2 * (i + count) + 1] === ty) count++;
    runs.push(count, tx, ty);
    i += count;
  }
  const shades = Int8Array.from(fill.shades, (s) =>
    Math.max(-SHADE_STEPS, Math.min(SHADE_STEPS, Math.round((s / FILL_SHADE_RANGE) * SHADE_STEPS))),
  );
  const a = anchorPx(fill, anchor);
  return {
    v: FORMAT,
    level: [fill.levelW, fill.levelH],
    at: [fill.mapX - a.x, fill.mapY - a.y],
    size: [fill.mapW, fill.mapH],
    offsets: toBase64(new Uint8Array(Int16Array.from(runs).buffer)),
    shades: toBase64(new Uint8Array(shades.buffer)),
    seed: fill.seed,
    photo: stamp.photo,
    look: stamp.look,
    cover: stamp.cover,
  };
}

const isPair = (v: unknown): v is [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

/** A stored fill read back, wherever its spot is: what the texture holds. */
export interface FillBlock {
  levelW: number;
  levelH: number;
  mapW: number;
  mapH: number;
  /** The map's first pixel from the spot's anchor, level pixels. */
  at: [number, number];
  offsets: Int16Array;
  shadeCols: number;
  shadeRows: number;
  shades: Float32Array;
  seed: number;
  /** What it was worked out for; null for a fill stamped with none. */
  stamp: FillStamp | null;
  /** Its photo's owner key; 0, 0 (no photo's) without a stamp. */
  owner: [number, number];
}

// A stored value is replaced, never edited, so each is read once.
const blocks = new WeakMap<object, FillBlock | null>();

/** The fill stored as `value`, or null for anything that isn't a whole stored
 *  fill. The same value gives the same block. */
export function fillBlock(value: unknown): FillBlock | null {
  if (typeof value !== "object" || value === null) return null;
  if (!blocks.has(value)) blocks.set(value, readBlock(value as Partial<StoredFill>));
  return blocks.get(value) ?? null;
}

function readBlock(s: Partial<StoredFill>): FillBlock | null {
  if (s.v !== FORMAT || !isPair(s.level) || !isPair(s.at) || !isPair(s.size)) return null;
  if (typeof s.offsets !== "string" || typeof s.shades !== "string") return null;
  const [levelW, levelH] = s.level;
  const [mapW, mapH] = s.size;
  if (![levelW, levelH, mapW, mapH].every((n) => Number.isInteger(n) && n > 0 && n < 2048)) return null;
  let runs: Int16Array;
  let shadeBytes: Int8Array;
  try {
    const rb = fromBase64(s.offsets);
    runs = new Int16Array(rb.buffer, 0, Math.floor(rb.length / 2));
    shadeBytes = new Int8Array(fromBase64(s.shades).buffer);
  } catch {
    return null;
  }
  const offsets = new Int16Array(mapW * mapH * 2);
  let at = 0;
  for (let r = 0; r + 2 < runs.length; r += 3) {
    const count = runs[r];
    if (count < 1 || at + count > mapW * mapH) return null;
    for (let k = 0; k < count; k++, at++) {
      offsets[2 * at] = runs[r + 1];
      offsets[2 * at + 1] = runs[r + 2];
    }
  }
  const shadeCols = Math.ceil(mapW / FILL_SHADE_CELL);
  const shadeRows = Math.ceil(mapH / FILL_SHADE_CELL);
  const stamp =
    typeof s.photo === "string" && typeof s.look === "string" && typeof s.cover === "string"
      ? { photo: s.photo, look: s.look, cover: s.cover }
      : null;
  if (at !== mapW * mapH || shadeBytes.length !== shadeCols * shadeRows * 3) return null;
  return {
    levelW,
    levelH,
    mapW,
    mapH,
    at: [s.at[0], s.at[1]],
    offsets,
    shadeCols,
    shadeRows,
    shades: Float32Array.from(shadeBytes, (q) => (q / SHADE_STEPS) * FILL_SHADE_RANGE),
    seed: typeof s.seed === "number" ? s.seed : 0,
    stamp,
    owner: stamp ? ownerKey(stamp.photo) : [0, 0],
  };
}

/** The fill spot `anchor` stores as `value`, placed on the spot; null for
 *  anything that isn't a whole stored fill. */
export function decodeFill(value: unknown, anchor: FillAnchor): HealFill | null {
  const b = fillBlock(value);
  if (!b) return null;
  const a = anchorPx(b, anchor);
  return {
    levelW: b.levelW,
    levelH: b.levelH,
    mapX: a.x + b.at[0],
    mapY: a.y + b.at[1],
    mapW: b.mapW,
    mapH: b.mapH,
    offsets: b.offsets,
    shadeCols: b.shadeCols,
    shadeRows: b.shadeRows,
    shades: b.shades,
    seed: b.seed,
    cost: 0,
  };
}

const EMPTY: StageTextureData = { data: new Float32Array(4), width: 1, height: 1, format: "rgba16f", version: 0 };

let last: { blocks: readonly (FillBlock | null)[]; built: { texture: StageTextureData; starts: number[] } } | null = null;

// FNV-1a over a block's numbers, for the texture's version.
function hashInto(h: number, values: ArrayLike<number>): number {
  for (let i = 0; i < values.length; i++) h = Math.imul(h ^ (Math.round(values[i] * 4096) | 0), 0x01000193);
  return h;
}

/** The fills of a photo's spots, in the stage's order (null for a spot
 *  without one), as one texture, and per spot its block's start plus one (0
 *  for none). The same blocks give the same texture object. */
export function fillTexture(fills: readonly (FillBlock | null)[]): { texture: StageTextureData; starts: number[] } {
  if (last && last.blocks.length === fills.length && last.blocks.every((f, i) => f === fills[i])) return last.built;
  const starts: number[] = [];
  let texels = 0;
  for (const f of fills) {
    if (!f) {
      starts.push(0);
      continue;
    }
    starts.push(texels + 1);
    texels += FILL_HEAD_TEXELS + Math.ceil((f.mapW * f.mapH) / 2) + f.shadeCols * f.shadeRows;
  }
  let built: { texture: StageTextureData; starts: number[] };
  if (texels === 0) {
    built = { texture: EMPTY, starts };
  } else {
    const height = Math.ceil(texels / FILL_TEX_WIDTH);
    const data = new Float32Array(FILL_TEX_WIDTH * height * 4);
    let h = 0x811c9dc5;
    fills.forEach((f, i) => {
      if (!f) return;
      const base = (starts[i] - 1) * 4;
      const [ax, ay] = f.at;
      const wholeX = Math.floor(ax);
      const wholeY = Math.floor(ay);
      data.set([f.mapW, f.mapH, f.levelW, f.levelH, f.shadeCols, f.shadeRows, ...f.owner, wholeX, wholeY, ax - wholeX, ay - wholeY], base);
      data.set(f.offsets, base + FILL_HEAD_TEXELS * 4);
      const shades = base + (FILL_HEAD_TEXELS + Math.ceil((f.mapW * f.mapH) / 2)) * 4;
      for (let c = 0; c < f.shadeCols * f.shadeRows; c++) data.set(f.shades.subarray(c * 3, c * 3 + 3), shades + c * 4);
      h = hashInto(hashInto(hashInto(hashInto(h, f.offsets), f.shades), f.at), f.owner);
    });
    built = { texture: { data, width: FILL_TEX_WIDTH, height, format: "rgba16f", version: (h >>> 0) + 1 }, starts };
  }
  last = { blocks: fills, built };
  return built;
}
