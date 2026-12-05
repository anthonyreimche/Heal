// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

import { describe, expect, it } from "vitest";
import type { BrushDab } from "../src/safelight";
import { fillShade, fillTaps, findHealFill } from "../src/heal-fill";
import type { HealFill } from "../src/heal-fill";
import { findHealSource, setHealSourceImage } from "../src/heal-source";
import { rasterizeRegion, regionAnchor } from "../src/heal-region";
import type { HealRegion } from "../src/heal-region";

type RGB = [number, number, number];

function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const grey = (v: number): RGB => {
  const c = Math.max(0, Math.min(255, Math.round(v)));
  return [c, c, c];
};

interface Scene {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

function scene(w: number, h: number, colorAt: (x: number, y: number) => RGB): Scene {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = colorAt(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  setHealSourceImage(data, w, h);
  return { w, h, data };
}

// Bright grainy sky over dark grainy rock meeting at `horizon`, with dark posts
// standing across the horizon every `every` px: wherever a whole spot is moved
// along the horizon it lands on a post, and up or down it leaves the frame.
const SKY = 200;
const ROCK = 70;
const POST = 5;
function postsScene(w: number, h: number, horizon: number, every: number, skip: (x: number) => boolean): Scene {
  return scene(w, h, (x, y) => {
    const post = x % every < 6 && Math.abs(y - horizon) < 22 && !skip(x);
    if (post) return grey(POST);
    return grey((y < horizon ? SKY : ROCK) + (hash(x, y) * 2 - 1) * 10);
  });
}

const circle = (x: number, y: number, radius: number, feather = 0.25): HealRegion => ({
  kind: "circle",
  x,
  y,
  radius,
  feather,
});
const dab = (x: number, y: number, radius: number, feather = 0.5): BrushDab => ({ x, y, radius, feather, erase: false });
function stroke(x0: number, y0: number, x1: number, y1: number, radius: number, aspect: number): HealRegion {
  const n = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * aspect, y1 - y0) / (radius * 0.25)));
  const dabs: BrushDab[] = [];
  for (let i = 0; i <= n; i++) dabs.push(dab(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, radius));
  return { kind: "brush", dabs };
}

const sampleAt = (s: Scene, u: number, v: number): number => {
  const x = Math.min(s.w - 1, Math.max(0, Math.round(u * s.w - 0.5)));
  const y = Math.min(s.h - 1, Math.max(0, Math.round(v * s.h - 0.5)));
  return s.data[(y * s.w + x) * 4];
};

/** The fill's copy at (u, v), as the stage draws it before its recolour. */
const drawn = (s: Scene, fill: HealFill, u: number, v: number): number =>
  fillTaps(fill, u, v).reduce((sum, t) => sum + t.weight * sampleAt(s, u + t.x, v + t.y), 0);

/** Every pixel centre of `s` inside the spot's blemish, in UV. */
function blemish(s: Scene, region: HealRegion): { u: number; v: number }[] {
  const rr = rasterizeRegion(region, s.w, s.h);
  if (!rr) throw new Error("region has no pixels");
  const out: { u: number; v: number }[] = [];
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) if (rr.distToInterior(x, y) === 0) out.push({ u: (x + 0.5) / s.w, v: (y + 0.5) / s.h });
  }
  return out;
}

function fillOf(region: HealRegion, options?: Parameters<typeof findHealFill>[1]): HealFill {
  const fill = findHealFill(region, options);
  if (!fill) throw new Error("findHealFill found no fill");
  return fill;
}

describe("findHealFill", () => {
  it("finds nothing before core hands over the photo", () => {
    setHealSourceImage(new Uint8ClampedArray(0), 0, 0);
    expect(findHealFill(circle(0.5, 0.5, 0.1))).toBeNull();
  });

  it("fills a spot that no single shifted copy can clear, sky from sky and rock from rock", () => {
    const s = postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const region = circle(0.5, 0.5, 0.15);
    // The scene is a hard one: a plain heal pastes a post.
    const single = findHealSource(region, "heal");
    if (single) {
      const a = regionAnchor(region);
      const darkest = Math.min(...blemish(s, region).map((p) => sampleAt(s, p.u + single.x - a.x, p.v + single.y - a.y)));
      expect(darkest).toBeLessThan(40);
    }
    const fill = fillOf(region);
    for (const p of blemish(s, region)) {
      const y = p.v * s.h;
      const got = drawn(s, fill, p.u, p.v);
      expect(got, `pixel at ${p.u.toFixed(3)}, ${p.v.toFixed(3)}`).toBeGreaterThan(40);
      if (y < 75) expect(got).toBeGreaterThan(160);
      if (y > 85) expect(got).toBeLessThan(110);
    }
  });

  it("never copies from the blemish it fills, nor from outside the photo", () => {
    const s = postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const region = circle(0.5, 0.5, 0.15);
    const fill = fillOf(region);
    const rr = rasterizeRegion(region, s.w, s.h)!;
    const outer = 0.15 * 1.25;
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        const u = (x + 0.5) / s.w;
        const v = (y + 0.5) / s.h;
        if (Math.hypot((u - 0.5) * (s.w / s.h), v - 0.5) >= outer) continue;
        for (const t of fillTaps(fill, u, v)) {
          const sx = (u + t.x) * s.w - 0.5;
          const sy = (v + t.y) * s.h - 0.5;
          expect(sx).toBeGreaterThanOrEqual(-0.5);
          expect(sy).toBeGreaterThanOrEqual(-0.5);
          expect(sx).toBeLessThanOrEqual(s.w - 0.5);
          expect(sy).toBeLessThanOrEqual(s.h - 0.5);
          expect(rr.distToInterior(sx, sy), `tap of ${x}, ${y}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("weighs each pixel's copies to one, from at most four places", () => {
    postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const fill = fillOf(circle(0.5, 0.5, 0.15));
    for (let k = 0; k < 400; k++) {
      const taps = fillTaps(fill, 0.35 + hash(k, 1) * 0.3, 0.3 + hash(k, 2) * 0.4);
      expect(taps.length).toBeGreaterThan(0);
      expect(taps.length).toBeLessThanOrEqual(4);
      expect(taps.reduce((sum, t) => sum + t.weight, 0)).toBeCloseTo(1, 9);
    }
  });

  it("maps every pixel the stage draws, and takes the photo round the spot to be itself", () => {
    const s = postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const fill = fillOf(circle(0.5, 0.5, 0.15));
    expect(fill.offsets).toHaveLength(fill.mapW * fill.mapH * 2);
    expect(fill.shades).toHaveLength(fill.shadeCols * fill.shadeRows * 3);
    // The spot draws to its radius times one and a quarter; the map covers it.
    const r = 0.15 * 1.25 * s.h;
    expect(fill.mapX).toBeLessThanOrEqual(128 - r);
    expect(fill.mapX + fill.mapW - 1).toBeGreaterThanOrEqual(128 + r - 1);
    // Far enough from the blemish, a pixel copies itself.
    const u = (128 - r + 1 + 0.5) / s.w;
    expect(fillTaps(fill, u, 0.5).every((t) => t.x === 0 && t.y === 0)).toBe(true);
    for (const v of fillShade(fill, u, 0.5)) expect(Math.abs(v)).toBeLessThan(0.02);
  });

  it("finds the same fill every time, so an edit always draws alike", () => {
    postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const region = circle(0.5, 0.5, 0.15);
    expect(fillOf(region)).toEqual(fillOf(region));
  });

  it("keeps the spot's surroundings where the copy fades out into them", () => {
    const s = postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const fill = fillOf(circle(0.5, 0.5, 0.15));
    // The feather ring, between the radius and its outer edge, holds the photo
    // as it was; the copy laid over it should look the same.
    let diff = 0;
    let n = 0;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * 2 * Math.PI;
      const u = 0.5 + (Math.cos(a) * 0.15 * 1.12) / (s.w / s.h);
      const v = 0.5 + Math.sin(a) * 0.15 * 1.12;
      if (Math.abs(v * s.h - 80) < 4) continue;
      diff += Math.abs(drawn(s, fill, u, v) - sampleAt(s, u, v));
      n++;
    }
    expect(diff / n).toBeLessThan(25);
  });

  it("fills a brush stroke along the horizon from both sides of it", () => {
    // Posts well clear of the stroke: what is tested here is that both sides
    // carry on across it.
    const s = postsScene(320, 160, 80, 40, (x) => x > 40 && x < 280);
    const region = stroke(0.4, 0.5, 0.6, 0.5, 0.12, 2);
    const fill = fillOf(region);
    for (const p of blemish(s, region)) {
      const y = p.v * s.h;
      const got = drawn(s, fill, p.u, p.v);
      expect(got).toBeGreaterThan(40);
      if (y < 75) expect(got).toBeGreaterThan(160);
      if (y > 85) expect(got).toBeLessThan(110);
    }
  });

  it("finds another fill from another seed", () => {
    postsScene(256, 160, 80, 40, (x) => Math.abs(x - 128) < 40);
    const region = circle(0.5, 0.5, 0.15);
    const first = fillOf(region);
    const next = fillOf(region, { seed: 1 });
    expect(next.seed).toBe(1);
    expect(Array.from(next.offsets)).not.toEqual(Array.from(first.offsets));
  });

  it("fills within a generous time budget on a full-size frame", () => {
    scene(1024, 684, (x, y) => grey(100 + (hash(x, y) * 2 - 1) * 25 + (x > 600 ? 60 : 0) + 30 * Math.sin(y / 9)));
    const regions: HealRegion[] = [
      circle(0.3, 0.4, 0.01),
      circle(0.5, 0.5, 0.05),
      circle(0.4, 0.3, 0.2, 0.5),
      stroke(0.2, 0.6, 0.45, 0.6, 0.08, 1024 / 684),
    ];
    findHealFill(regions[0]);
    for (const region of regions) {
      const t0 = performance.now();
      const fill = findHealFill(region);
      expect(performance.now() - t0).toBeLessThan(1500);
      expect(fill).not.toBeNull();
    }
  });
});
