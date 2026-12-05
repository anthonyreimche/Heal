// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

import { describe, expect, it } from "vitest";
import { FILL_TEX_WIDTH, decodeFill, encodeFill, fillBlock, fillTexture, imageLook, ownerTexture, sameLook } from "../src/fill-data";
import type { FillStamp } from "../src/fill-data";
import { FILL_SHADE_RANGE, fillShade, fillTaps } from "../src/heal-fill";
import type { HealFill } from "../src/heal-fill";

const anchor = { dstX: 0.41, dstY: 0.37 };
const STAMP: FillStamp = { photo: "photo-1", look: "AAAA", cover: "c0ffee" };

function fill(seed: number, mapW = 23, mapH = 17): HealFill {
  const offsets = Int16Array.from({ length: mapW * mapH * 2 }, (_, i) => {
    const px = Math.floor(i / 2);
    // Runs of one offset, as a completion leaves them, and some noise.
    const run = Math.floor(px / 9) % 3;
    return i % 2 === 0 ? [-40, 35, 12][run] + (px % 31 === 0 ? seed : 0) : [5, -22, 30][run];
  });
  const shadeCols = Math.ceil(mapW / 4);
  const shadeRows = Math.ceil(mapH / 4);
  const shades = Float32Array.from({ length: shadeCols * shadeRows * 3 }, (_, i) => (((i * 37 + seed) % 61) / 30 - 1) * 0.2);
  return { levelW: 512, levelH: 342, mapX: 190, mapY: 110, mapW, mapH, offsets, shadeCols, shadeRows, shades, seed, cost: 0 };
}

describe("encodeFill and decodeFill", () => {
  it("stores a fill as plain JSON a spot can carry", () => {
    const stored = encodeFill(fill(1), anchor, STAMP);
    expect(JSON.parse(JSON.stringify(stored))).toEqual(stored);
  });

  it("gives back the same copies, and the shades to within a step", () => {
    const f = fill(2);
    const back = decodeFill(encodeFill(f, anchor, STAMP), anchor);
    expect(back).not.toBeNull();
    expect(Array.from(back!.offsets)).toEqual(Array.from(f.offsets));
    for (let k = 0; k < 60; k++) {
      const u = (f.mapX + (k % 10) * 2.3 + 0.5) / f.levelW;
      const v = (f.mapY + Math.floor(k / 10) * 2.9 + 0.5) / f.levelH;
      const want = fillTaps(f, u, v);
      const got = fillTaps(back!, u, v);
      expect(got.map((t) => [t.x, t.y])).toEqual(want.map((t) => [t.x, t.y]));
      got.forEach((t, i) => expect(t.weight).toBeCloseTo(want[i].weight, 9));
      fillShade(back!, u, v).forEach((s, c) => expect(Math.abs(s - fillShade(f, u, v)[c])).toBeLessThanOrEqual(FILL_SHADE_RANGE / 127));
    }
  });

  it("moves the fill with its spot, so a moved spot copies from the same offsets", () => {
    const f = fill(3);
    const stored = encodeFill(f, anchor, STAMP);
    const moved = decodeFill(stored, { dstX: anchor.dstX + 0.1, dstY: anchor.dstY - 0.05 })!;
    const u = (f.mapX + 7.25 + 0.5) / f.levelW;
    const v = (f.mapY + 4.25 + 0.5) / f.levelH;
    const was = fillTaps(f, u, v);
    const now = fillTaps(moved, u + 0.1, v - 0.05);
    expect(now.map((t) => [t.x, t.y])).toEqual(was.map((t) => [t.x, t.y]));
  });

  it("keeps the photo, its look and the spot's cover the fill was worked out for", () => {
    expect(fillBlock(encodeFill(fill(1), anchor, STAMP))?.stamp).toEqual(STAMP);
    const { photo: _photo, ...unstamped } = encodeFill(fill(1), anchor, STAMP);
    expect(fillBlock(unstamped)?.stamp).toBeNull();
  });

  it("reads nothing from a value that isn't a stored fill", () => {
    for (const v of [undefined, null, 3, "x", {}, { v: 2 }, { ...encodeFill(fill(1), anchor, STAMP), size: [5, 5] }]) {
      expect(decodeFill(v, anchor)).toBeNull();
    }
  });
});

describe("fillTexture", () => {
  it("is an empty one-texel texture with no fills, the same object each time", () => {
    const a = fillTexture([]);
    expect(a.starts).toEqual([]);
    expect(a.texture).toMatchObject({ width: 1, height: 1, format: "rgba16f" });
    expect(fillTexture([]).texture).toBe(a.texture);
  });

  it("lays each fill out where its start says, its header, offsets and shades whole numbers or halves exactly", () => {
    const f = fill(4);
    const { texture, starts } = fillTexture([null, fillBlock(encodeFill(f, anchor, STAMP)), null]);
    expect(texture.width).toBe(FILL_TEX_WIDTH);
    expect(starts[0]).toBe(0);
    expect(starts[2]).toBe(0);
    const base = starts[1] - 1;
    const texel = (i: number) => Array.from(texture.data.slice(i * 4, i * 4 + 4));
    expect(texel(base)).toEqual([f.mapW, f.mapH, f.levelW, f.levelH]);
    expect(texel(base + 1).slice(0, 2)).toEqual([f.shadeCols, f.shadeRows]);
    // The map's place from the anchor: whole part, then fraction.
    const [wx, wy, fx, fy] = texel(base + 2);
    expect(wx + fx).toBeCloseTo(f.mapX - (anchor.dstX * f.levelW - 0.5), 3);
    expect(wy + fy).toBeCloseTo(f.mapY - (anchor.dstY * f.levelH - 0.5), 3);
    expect(Number.isInteger(wx) && fx >= 0 && fx < 1).toBe(true);
    expect(texel(base + 3)).toEqual(Array.from(f.offsets.slice(0, 4)));
  });

  it("keeps the same texture, version and all, for the same fills", () => {
    const stored = encodeFill(fill(5), anchor, STAMP);
    const a = fillTexture([fillBlock(stored)]);
    expect(fillTexture([fillBlock(stored)]).texture).toBe(a.texture);
    expect(fillTexture([fillBlock(encodeFill(fill(6), anchor, STAMP))]).texture.version).not.toBe(a.texture.version);
  });

  it("heads each fill with its photo's owner key, which only that photo's owner texture holds", () => {
    const texelOf = (stamp: FillStamp | null) => {
      const stored = encodeFill(fill(7), anchor, STAMP);
      const value = stamp ? { ...stored, photo: stamp.photo } : (({ photo: _p, ...rest }) => rest)(stored);
      const { texture, starts } = fillTexture([fillBlock(value)]);
      // Texel 1 of the block, which starts at starts[0] - 1.
      return Array.from(texture.data.slice(starts[0] * 4, starts[0] * 4 + 4));
    };
    const owner = (photo: string) => Array.from(ownerTexture(photo).data.slice(0, 2));
    const [, , a, b] = texelOf(STAMP);
    expect([a, b]).toEqual(owner(STAMP.photo));
    for (const k of [a, b]) expect(Number.isInteger(k) && k >= 1 && k <= 2047).toBe(true);
    expect(owner("photo-2")).not.toEqual(owner(STAMP.photo));
    // A fill with no photo of its own owns none: no owner texture holds 0.
    expect(texelOf(null).slice(2)).toEqual([0, 0]);
    expect(ownerTexture(STAMP.photo)).toMatchObject({ width: 1, height: 1, format: "rgba16f" });
  });
});

describe("imageLook", () => {
  const image = (w: number, h: number, at: (x: number, y: number) => number) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        data.fill(at(x, y), (y * w + x) * 4, (y * w + x) * 4 + 3);
        data[(y * w + x) * 4 + 3] = 255;
      }
    return data;
  };
  const scene = (x: number, y: number) => (x < 60 ? 200 : 40) + ((x * 7 + y * 13) % 23);

  it("finds the same look in the same photo decoded again, a level or two off here and there", () => {
    const a = imageLook(image(160, 100, scene), 160, 100);
    const b = imageLook(image(160, 100, (x, y) => scene(x, y) + ((x * 31 + y * 17) % 5) - 2), 160, 100);
    expect(sameLook(a, b)).toBe(true);
  });

  it("tells another photo apart, even one much like it", () => {
    const a = imageLook(image(160, 100, scene), 160, 100);
    const shifted = imageLook(image(160, 100, (x, y) => scene(x + 12, y)), 160, 100);
    const darker = imageLook(image(160, 100, (x, y) => scene(x, y) - 12), 160, 100);
    expect(sameLook(a, shifted)).toBe(false);
    expect(sameLook(a, darker)).toBe(false);
    expect(sameLook(a, "")).toBe(false);
  });
});
