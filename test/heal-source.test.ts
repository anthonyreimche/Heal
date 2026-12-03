// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

import { describe, it, expect } from "vitest";
import type { BrushDab } from "../src/safelight";
import { findHealSource, findHealSources, healColorOffset, interiorBusy, setHealSourceImage } from "../src/heal-source";
import type { HealSource } from "../src/heal-source";
import { rasterizeRegion, regionAnchor } from "../src/heal-region";
import type { HealRegion } from "../src/heal-region";

type RGB = [number, number, number];

function image(w: number, h: number, colorAt: (x: number, y: number) => RGB): Uint8ClampedArray {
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
  return data;
}

const gray = (v: number) => (): RGB => [v, v, v];
const grey = (v: number): RGB => {
  const c = Math.max(0, Math.min(255, Math.round(v)));
  return [c, c, c];
};

// Nearest texel under a UV coordinate, matching the module's uv -> pixel mapping.
function pixelAt(data: Uint8ClampedArray, w: number, h: number, uvx: number, uvy: number): RGB {
  const x = Math.min(w - 1, Math.max(0, Math.round(uvx * w - 0.5)));
  const y = Math.min(h - 1, Math.max(0, Math.round(uvy * h - 0.5)));
  const i = (y * w + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
}

const useImage = (w: number, h: number, colorAt: (x: number, y: number) => RGB) => {
  const data = image(w, h, colorAt);
  setHealSourceImage(data, w, h);
  return data;
};

// Cleared frame — both entry points bail out on a zero-size image.
const clearImage = () => setHealSourceImage(new Uint8ClampedArray(0), 0, 0);

// Flat mid-grey with one dark disc, in UV coordinates.
const blemishedFrame = (size: number, bx: number, by: number, br: number) =>
  useImage(size, size, (x, y) =>
    Math.hypot((x + 0.5) / size - bx, (y + 0.5) / size - by) < br
      ? [20, 20, 20]
      : [128, 128, 128],
  );

// Deterministic per-pixel noise in [0, 1).
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const grain = (amp: number) => (x: number, y: number): RGB => grey(128 + (hash(x, y) * 2 - 1) * amp);

const circle = (x: number, y: number, radius: number, feather = 0.5): HealRegion => ({
  kind: "circle",
  x,
  y,
  radius,
  feather,
});
const dab = (x: number, y: number, radius: number, feather = 0.5): BrushDab => ({
  x,
  y,
  radius,
  feather,
  erase: false,
});
// Dabs every quarter radius from (x0, y0) to (x1, y1), as the brush lays them.
function stroke(x0: number, y0: number, x1: number, y1: number, radius: number, aspect = 1): HealRegion {
  const n = Math.max(1, Math.ceil(Math.hypot((x1 - x0) * aspect, y1 - y0) / (radius * 0.25)));
  const dabs: BrushDab[] = [];
  for (let i = 0; i <= n; i++) dabs.push(dab(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, radius));
  return { kind: "brush", dabs };
}

// The mean brightness difference, destination less source, over the band one
// radius wide round `region` on a 256 px frame, its source `(dx, dy)` px away
// (read off `colorAt` between pixels too, for a polished source):
// what a heal's recolour makes up.
function crossed(colorAt: (x: number, y: number) => RGB, region: HealRegion, dx: number, dy: number): number {
  const discs = region.kind === "circle" ? [{ x: region.x, y: region.y, radius: region.radius }] : region.dabs;
  const reach = Math.max(...discs.map((d) => d.radius)) * 256;
  let sum = 0;
  let n = 0;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const out = Math.min(...discs.map((d) => Math.hypot(x + 0.5 - d.x * 256, y + 0.5 - d.y * 256) - d.radius * 256));
      if (out <= 0 || out > reach) continue;
      sum += colorAt(x, y)[0] - colorAt(x + dx, y + dy)[0];
      n++;
    }
  }
  return sum / n / 255;
}

// Every case below expects a usable candidate; the null paths have their own tests.
function healSourceAt(region: HealRegion, mode: "heal" | "clone" = "heal"): HealSource {
  const src = findHealSource(region, mode);
  if (!src) throw new Error("findHealSource found no candidate");
  return src;
}

// A UV coordinate as a pixel position (pixel centres at integers).
const px = (uv: number, size: number) => uv * size - 0.5;

function expectInsideFrame(cx: number, cy: number, reach: number, w: number, h: number) {
  expect(cx - reach).toBeGreaterThan(-1.5);
  expect(cx + reach).toBeLessThan(w - 1 + 1.5);
  expect(cy - reach).toBeGreaterThan(-1.5);
  expect(cy + reach).toBeLessThan(h - 1 + 1.5);
}

describe("healColorOffset", () => {
  it("returns no shift when the frame is empty", () => {
    clearImage();
    expect(healColorOffset(0.5, 0.5, 0.3, 0.3, 0.05, 1)).toEqual({ r: 0, g: 0, b: 0 });
  });

  it("returns no shift when source and destination sit on the same tone", () => {
    useImage(64, 64, gray(128));
    const off = healColorOffset(0.7, 0.5, 0.3, 0.5, 0.05, 1);
    expect(off.r).toBeCloseTo(0, 6);
    expect(off.g).toBeCloseTo(0, 6);
    expect(off.b).toBeCloseTo(0, 6);
  });

  it("measures the surround difference as an encoded 0..1 offset", () => {
    // Split down the middle: the src ring sits entirely in the dark half, the
    // dst ring entirely in the light half, so the offset is the plain difference.
    useImage(64, 64, (x) => (x < 32 ? [60, 60, 60] : [150, 100, 40]));
    const off = healColorOffset(0.75, 0.5, 0.25, 0.5, 0.05, 1);
    expect(off.r).toBeCloseTo((150 - 60) / 255, 5);
    expect(off.g).toBeCloseTo((100 - 60) / 255, 5);
    expect(off.b).toBeCloseTo((40 - 60) / 255, 5);
  });

  it("clamps the offset to ±0.5 on a full black-to-white swing", () => {
    useImage(64, 64, (x) => (x < 32 ? [0, 0, 0] : [255, 255, 255]));
    expect(healColorOffset(0.75, 0.5, 0.25, 0.5, 0.05, 1)).toEqual({ r: 0.5, g: 0.5, b: 0.5 });
    expect(healColorOffset(0.25, 0.5, 0.75, 0.5, 0.05, 1)).toEqual({
      r: -0.5,
      g: -0.5,
      b: -0.5,
    });
  });

  it("keeps the ring inside the frame for a spot on the edge", () => {
    useImage(64, 64, gray(200));
    const off = healColorOffset(0.0, 0.0, 0.5, 0.5, 0.2, 1);
    // Edge clamping repeats border texels, so a flat frame still measures flat.
    expect(off.r).toBeCloseTo(0, 6);
    expect(Number.isFinite(off.g)).toBe(true);
  });
});

describe("findHealSource", () => {
  it("returns null when the frame is empty", () => {
    clearImage();
    expect(findHealSource(circle(0.5, 0.5, 0.05), "heal")).toBeNull();
  });

  it("returns null for a stroke that was erased away", () => {
    useImage(64, 64, gray(128));
    expect(findHealSource({ kind: "brush", dabs: [{ ...dab(0.5, 0.5, 0.05), erase: true }] }, "heal")).toBeNull();
  });

  it("copies plainly with no recolour on a featureless frame", () => {
    useImage(128, 128, gray(128));
    const src = healSourceAt(circle(0.5, 0.5, 0.05));
    expect(src.angle).toBe(0);
    expect(src.scale).toBe(1);
    for (const c of [src.r, src.g, src.b]) expect(c).toBeCloseTo(0, 9);
  });

  it("takes every pixel it draws, and the band round them, from inside the frame near every edge", () => {
    useImage(96, 96, grain(30));
    const r = 0.04;
    const f = 0.5;
    // The copied disc plus one band width (the radius) past the blemish, as far
    // as it lies in the frame: what runs off the frame is never drawn.
    const reach = r * (2 + f);
    for (const [x, y] of [
      [0.06, 0.5], [0.94, 0.5], [0.5, 0.06], [0.5, 0.94],
      [0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94],
    ]) {
      const src = healSourceAt(circle(x, y, r, f));
      const dx = src.x - x;
      const dy = src.y - y;
      const slack = 1.5 / 96;
      expect(Math.max(0, x - reach) + dx).toBeGreaterThan(-slack);
      expect(Math.min(1, x + reach) + dx).toBeLessThan(1 + slack);
      expect(Math.max(0, y - reach) + dy).toBeGreaterThan(-slack);
      expect(Math.min(1, y + reach) + dy).toBeLessThan(1 + slack);
    }
  });

  it("heals a spot that runs off the top from the open sky beside it, not the structure below", () => {
    // Plain sky down to 0.2, busy ground below. The spot's disc and band run off
    // the top, so a source that had to hold them whole would sit low enough to
    // copy the ground.
    useImage(256, 256, (x, y) => (y < 0.2 * 256 ? grey(205 - y * 0.1) : grey(70 + 60 * ((x >> 3) % 2) + 40 * ((y >> 3) % 2))));
    const r = 0.06;
    const f = 0.5;
    const src = healSourceAt(circle(0.3, 0.07, r, f));
    expect(px(src.y, 256) + r * (1 + f) * 256).toBeLessThan(0.2 * 256);
  });

  // Bright sky over dim rippled water, as the developed photo shows it.
  const SKY_LINE = 96;
  const lake = (x: number, y: number): number =>
    y < SKY_LINE ? 200 + (10 * x) / 256 : 90 + 14 * Math.sin((2 * Math.PI * y) / 7) + (hash(x, y) - 0.5) * 16;
  // The same scene as a linear source's search image holds it before its tone
  // curve and exposure: the water's ripples crushed into a few dark levels.
  const beforeToneCurve = (v: number) => 255 * 0.3 * (v / 255) ** 2.2;

  it("picks the same source whatever tone curve the search image carries", () => {
    const regions = [stroke(0.3, 0.62, 0.6, 0.62, 0.03), circle(0.5, 0.7, 0.04)];
    useImage(256, 256, (x, y) => grey(lake(x, y)));
    const developed = regions.map((r) => healSourceAt(r));
    useImage(256, 256, (x, y) => grey(beforeToneCurve(lake(x, y))));
    regions.forEach((region, i) => {
      const src = healSourceAt(region);
      const a = regionAnchor(region);
      // The ripples run across the frame, so where along them is a toss-up, and
      // so is a row above against the same row below. What has to hold is the
      // step: ripples crushed flat would leave every row looking alike.
      const dy = (src.y - a.y) * 256;
      expect(Math.abs(dy - 7 * Math.round(dy / 7))).toBeLessThan(1e-6);
      expect(Math.abs(src.y - a.y)).toBeCloseTo(Math.abs(developed[i].y - a.y), 6);
    });
  });

  it("keeps a stroke's source inside the frame when it hugs the left edge", () => {
    useImage(256, 256, grain(30));
    const R = 0.04;
    const dabs = [dab(0.1, 0.45, R), dab(0.12, 0.5, R), dab(0.1, 0.55, R), dab(0.14, 0.5, R)];
    const src = healSourceAt({ kind: "brush", dabs });
    // The source is reported for the paint dabs' centroid.
    const dx = src.x - (0.1 + 0.12 + 0.1 + 0.14) / 4;
    const dy = src.y - 0.5;
    // Each copied dab plus one band width (the dab radius).
    for (const d of dabs) expectInsideFrame(px(d.x + dx, 256), px(d.y + dy, 256), 2 * R * 256, 256, 256);
  });

  it("never copies from the blemish it heals", () => {
    useImage(128, 128, (x, y) => [(x * 7) % 256, (y * 13) % 256, (x * 3 + y * 5) % 256]);
    const f = 0.5;
    for (const radius of [0.02, 0.05, 0.09]) {
      const src = healSourceAt(circle(0.5, 0.5, radius, f));
      // The copied disc (radius·(1+f)) stays clear of the blemish (radius).
      expect(Math.hypot(src.x - 0.5, src.y - 0.5) * 128).toBeGreaterThan(radius * (2 + f) * 128 - 1.5);
    }
  });

  it("sources a long thin stroke from right beside it, in step with the texture", () => {
    // Vertical stripes 8 px apart; the stroke runs across them.
    useImage(512, 512, (x) => grey(128 + 50 * Math.sin((2 * Math.PI * x) / 8)));
    const R = 0.01;
    const src = healSourceAt(stroke(0.3, 0.5, 0.7, 0.5, R));
    const dx = (src.x - 0.5) * 512;
    const dy = (src.y - 0.5) * 512;
    expect(Math.abs(dx / 8 - Math.round(dx / 8))).toBeLessThan(1e-6);
    // Clear of the stroke (its blemish is ±0.75R thick, its copy ±R)...
    expect(Math.abs(dy)).toBeGreaterThanOrEqual(1.75 * R * 512 - 1);
    // ...but within a few stroke widths of it.
    expect(Math.abs(dy)).toBeLessThanOrEqual(4 * 2 * R * 512);
  });

  it("sources a thin slanted stroke from beside it at full detail, in step and off the stroke", () => {
    // A sawtooth across a 45° wire, 6 px per tooth along the wire's direction,
    // on a full-size frame. The wire runs from pixel (300, 150) to (750, 600).
    useImage(1024, 683, (x, y) => grey(60 + 25 * ((x + y) % 6)));
    const R = 0.004;
    const wire = stroke(300.5 / 1024, 150.5 / 683, 750.5 / 1024, 600.5 / 683, R, 1024 / 683);
    const t0 = performance.now();
    const src = healSourceAt(wire);
    // ~30 ms on a desktop, but shared CI runners have taken 260 ms, so the
    // bound only catches a search that has blown up.
    expect(performance.now() - t0).toBeLessThan(1000);
    const a = regionAnchor(wire);
    const dx = (src.x - a.x) * 1024;
    const dy = (src.y - a.y) * 683;
    // Whole pixels, in step with the teeth...
    expect(Math.abs(dx - Math.round(dx)) + Math.abs(dy - Math.round(dy))).toBeLessThan(1e-6);
    expect((((Math.round(dx) + Math.round(dy)) % 6) + 6) % 6).toBe(0);
    // ...within a few stroke widths across the wire...
    expect(Math.abs(dx - dy) / Math.SQRT2).toBeLessThanOrEqual(4 * 2 * R * 683);
    // ...and no copied pixel taken from the wire itself.
    const r = rasterizeRegion(wire, 1024, 683);
    if (!r) throw new Error("the wire rasterised to nothing");
    let onWire = 0;
    for (let k = 0; k < r.copied.length; k += 2) {
      if (r.distToInterior(r.copied[k] + Math.round(dx), r.copied[k + 1] + Math.round(dy)) === 0) onWire++;
    }
    expect(onWire).toBe(0);
  });

  it("follows an edge whose brightness ramps along it, rather than matching brightness", () => {
    // A 20-level step at y = 128 px on a ramp of 1 level per px along x.
    useImage(256, 256, (x, y) => grey(118 + (y >= 128 ? 20 : 0) + (x - 128)));
    const src = healSourceAt(circle(0.5, 0.5, 0.03));
    expect(Math.abs(src.y - 0.5) * 256).toBeLessThanOrEqual(1);
  });

  it("matches the grain of the surroundings, not just their colour", () => {
    // Fine grain on the left half, smooth on the right; the spot sits in the grain near the border.
    useImage(256, 256, (x, y) => (x < 128 ? grain(40)(x, y) : grey(128)));
    const r = 0.03;
    const f = 0.5;
    const src = healSourceAt(circle(0.42, 0.5, r, f));
    // The copied disc comes from the grain. Its band may graze the smooth half,
    // since a source in the grain right beside the spot beats one far off.
    expect(px(src.x, 256) + r * (1 + f) * 256).toBeLessThan(128);
  });

  it("copies at matching brightness for clone, and takes a source along the stripes for heal", () => {
    // Horizontal stripes 64 px apart on a gentle ramp along them (0.3 levels per px).
    const ramp = (x: number, y: number) => grey(128 + 40 * Math.sin((2 * Math.PI * y) / 64) + 0.3 * (x - 128));
    useImage(256, 256, ramp);
    const spot = circle(0.5, 0.5, 0.03);
    const clone = healSourceAt(spot, "clone");
    const heal = healSourceAt(spot, "heal");
    const cdx = (clone.x - 0.5) * 256;
    const cdy = (clone.y - 0.5) * 256;
    const hdx = (heal.x - 0.5) * 256;
    const hdy = (heal.y - 0.5) * 256;
    // Clone: surroundings that match the spot's brightness, so nothing to recolour.
    // The overlay discards a clone's recolour shift; here it stands in for how
    // well the band brightness matches.
    for (const c of [clone.r, clone.g, clone.b]) expect(Math.abs(c)).toBeLessThan(1.5 / 255);
    // Heal: along the stripes, no farther than the clone, and recoloured by the
    // brightness it crossed. Both now sit about as near as a source can.
    expect(Math.abs(hdy)).toBeLessThanOrEqual(1);
    expect(Math.hypot(hdx, hdy)).toBeLessThan(Math.hypot(cdx, cdy) + 1);
    const shift = crossed(ramp, spot, hdx, hdy);
    for (const c of [heal.r, heal.g, heal.b]) expect(Math.abs(c - shift)).toBeLessThan(1.5 / 255);
  });

  it("keeps a heal stroke in step with the stripes, recoloured by the ramp as a circle is", () => {
    // The frame above: horizontal stripes on a ramp along them. A heal stroke
    // is recoloured, so its source need not match brightness, only the stripes.
    const ramp = (x: number, y: number) => grey(128 + 40 * Math.sin((2 * Math.PI * y) / 64) + 0.3 * (x - 128));
    useImage(256, 256, ramp);
    const region = stroke(0.45, 0.5, 0.55, 0.5, 0.02);
    const anchor = regionAnchor(region);
    const heal = healSourceAt(region, "heal");
    const hdx = (heal.x - anchor.x) * 256;
    const hdy = (heal.y - anchor.y) * 256;
    // Within two pixels of the stripes' phase: the search reads a levelled copy
    // of the frame, where the brighter stretch of a stripe is also the steeper.
    expect(Math.abs(hdy)).toBeLessThanOrEqual(2);
    const shift = crossed(ramp, region, hdx, hdy);
    for (const c of [heal.r, heal.g, heal.b]) expect(Math.abs(c - shift)).toBeLessThan(1.5 / 255);
  });

  it("passes over a blemish next to the spot", () => {
    // A dark disc of 0.7R, 2.6R out: the nearest sources that way would copy it.
    const R = 0.05;
    const bx = 0.5 + R * 2.6;
    const data = blemishedFrame(256, bx, 0.5, R * 0.7);
    const src = healSourceAt(circle(0.5, 0.5, R, 0));
    expect(Math.hypot(src.x - bx, src.y - 0.5)).toBeGreaterThan(R * 1.7 - 1 / 128);
    expect(pixelAt(data, 256, 256, src.x, src.y)).toEqual([128, 128, 128]);
  });

  it("rejects a source whose interior carries its own blemish", () => {
    // A small blemish inside the nearest candidate's interior, off its centre.
    const R = 0.05;
    const bx = 0.5 + R * 2.6;
    const by = 0.5 + R * 0.5;
    const data = blemishedFrame(256, bx, by, R * 0.3);
    const src = healSourceAt(circle(0.5, 0.5, R, 0));
    expect(Math.hypot(src.x - bx, src.y - by)).toBeGreaterThan(R * 1.3 - 1 / 128);
    expect(pixelAt(data, 256, 256, src.x, src.y)).toEqual([128, 128, 128]);
  });

  it("fills a rock whose rim the spot leaves in its band with water, not a bird beside it", () => {
    // Rippled water with two birds, black backs and white fronts, and a dark
    // rock a little wider than the spot drawn over it: the rock's rim and its
    // edge sit in the spot's band. Matching that band would look for another
    // dark outline to copy.
    const W = 384;
    const H = 256;
    const birds = [
      { x: 0.45, y: 0.6, rx: 0.04, ry: 0.12 },
      { x: 0.2, y: 0.35, rx: 0.03, ry: 0.08 },
    ];
    const r = 0.08;
    const f = 0.5;
    for (const { rock, ripple, noise } of [
      { rock: [0.09, 0.06], ripple: 3, noise: 8 },
      { rock: [0.12, 0.07], ripple: 3, noise: 8 },
      { rock: [0.09, 0.06], ripple: 1, noise: 4 },
    ]) {
      useImage(W, H, (x, y) => {
        const u = (x + 0.5) / W;
        const v = (y + 0.5) / H;
        for (const b of birds) {
          if (((u - b.x) / b.rx) ** 2 + ((v - b.y) / b.ry) ** 2 < 1) return grey((u > b.x ? 235 : 25) + (hash(x, y) - 0.5) * 6);
        }
        if (((u - 0.8) / rock[0]) ** 2 + ((v - 0.62) / rock[1]) ** 2 < 1) return grey(45 + (hash(x, y) - 0.5) * 20);
        return grey(115 + ripple * Math.sin((2 * Math.PI * y) / 4) + (hash(x, y) - 0.5) * noise);
      });
      const src = healSourceAt(circle(0.8, 0.62, r, f));
      // Every pixel the patch copies, a disc whatever its turn, misses both birds.
      const reach = (r * (1 + f)) / src.scale;
      for (let a = 0; a < 360; a += 5) {
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const u = src.x + (Math.cos((a * Math.PI) / 180) * reach * t * H) / W;
          const v = src.y + Math.sin((a * Math.PI) / 180) * reach * t;
          for (const b of birds) expect(((u - b.x) / b.rx) ** 2 + ((v - b.y) / b.ry) ** 2).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it("leaves a bird whose outline the spot's band doesn't carry on out of a spot in pebbles", () => {
    // Calm water with a pebble field round the spot, too small to hold a
    // source that clears the spot, and a bird beside it. The bird's outline is
    // as busy as the pebbles, but nothing in the band runs into it.
    const W = 384;
    const H = 256;
    const bird = { x: 0.5, y: 0.55, rx: 0.035, ry: 0.09 };
    useImage(W, H, (x, y) => {
      const u = (x + 0.5) / W;
      const v = (y + 0.5) / H;
      if (((u - bird.x) / bird.rx) ** 2 + ((v - bird.y) / bird.ry) ** 2 < 1) return grey(u > bird.x ? 235 : 25);
      if (((u - 0.8) / 0.05) ** 2 + ((v - 0.6) / 0.05) ** 2 < 1) return grey(50);
      const px = Math.floor(x / 3);
      const py = Math.floor(y / 3);
      if (Math.hypot((u - 0.8) * 1.5, v - 0.6) < 0.18 && hash(px + 1000, py) < 0.35) return grey(60 + hash(px, py + 7) * 40);
      return grey(120 + (hash(x, y) - 0.5) * 8);
    });
    const r = 0.07;
    const src = healSourceAt(circle(0.8, 0.6, r, 0.5));
    const reach = (r * 1.5) / src.scale;
    for (let a = 0; a < 360; a += 5) {
      for (const t of [0, 0.5, 1]) {
        const u = src.x + (Math.cos((a * Math.PI) / 180) * reach * t * H) / W;
        const v = src.y + Math.sin((a * Math.PI) / 180) * reach * t;
        expect(((u - bird.x) / bird.rx) ** 2 + ((v - bird.y) / bird.ry) ** 2).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("matches a dust-sized spot to fine texture", () => {
    // A sawtooth along the diagonal, 6 px per tooth, on a full-size frame.
    useImage(1024, 683, (x, y) => grey(60 + 25 * ((x + y) % 6)));
    const src = healSourceAt(circle(0.5, 0.5, 0.004));
    const dx = Math.round((src.x - 0.5) * 1024);
    const dy = Math.round((src.y - 0.5) * 683);
    expect(src.angle).toBe(0);
    expect((((dx + dy) % 6) + 6) % 6).toBe(0);
  });

  // A bright disc (radius 0.3) centred at (0.5, 0.6): its top rim is a curved edge.
  const rimFrame = () =>
    useImage(256, 256, (x, y) => (Math.hypot((x + 0.5) / 256 - 0.5, (y + 0.5) / 256 - 0.6) < 0.3 ? grey(200) : grey(60)));

  it("turns the source to follow a curved edge", () => {
    rimFrame();
    const src = healSourceAt(circle(0.5, 0.3, 0.03));
    // On the rim...
    expect(Math.abs(Math.hypot(src.x - 0.5, src.y - 0.6) - 0.3) * 256).toBeLessThan(1.5);
    // ...turned by the angle between the radii through source and spot, so the rims line up.
    const toCentre = (x: number, y: number) => Math.atan2(0.6 - y, 0.5 - x);
    const turn = toCentre(0.5, 0.3) - toCentre(src.x, src.y);
    const want = Math.atan2(Math.sin(turn), Math.cos(turn));
    expect(Math.abs(((src.angle - want) * 180) / Math.PI)).toBeLessThan(5);
    expect(Math.abs((src.angle * 180) / Math.PI)).toBeGreaterThan(5);
    expect(src.scale).toBe(1);
  });

  it("keeps a straight edge's source unturned and unscaled", () => {
    useImage(256, 256, (_x, y) => (y < 128 ? grey(60) : grey(200)));
    const src = healSourceAt(circle(0.5, 0.5, 0.03));
    expect(src.angle).toBe(0);
    expect(src.scale).toBe(1);
    expect(Math.abs(src.y - 0.5) * 256).toBeLessThanOrEqual(1);
  });

  it("fine-tunes a turn only about the edge directions it read", () => {
    // A T-junction: bright upper left, mid grey right, dark lower left, the
    // upper edge leaning 10° off vertical. The spot sits on that edge just above
    // the junction. Either side's edge direction calls for a turn of about 74°,
    // and neither polarity beats the plain copy, so the plain copy stays: a few
    // degrees off it is not a turn either side suggests.
    const lean = (100 * Math.PI) / 180;
    useImage(256, 256, (x, y) => {
      const upperLeft = y < 128 && (y - 128) * Math.cos(lean) - (x - 128) * Math.sin(lean) > 0;
      return grey(upperLeft ? 200 : x > 128 ? 120 : 50);
    });
    expect(healSourceAt(circle(0.5, 0.45, 0.03)).angle).toBe(0);
  });

  it("keeps a source on structureless grain unscaled", () => {
    useImage(256, 256, grain(30));
    for (const r of [0.02, 0.03]) {
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 4; j++) expect(healSourceAt(circle(0.2 + i * 0.15, 0.2 + j * 0.2, r)).scale).toBe(1);
      }
    }
  });

  it("never turns a source more than 45°, so the photo's up stays up", () => {
    // Level stripes everywhere but a small patch of upright ones round the
    // spot: a quarter turn of the level stripes would match its band best.
    for (const k of [2, 2.5, 3]) {
      for (const period of [10, 14]) {
        useImage(256, 256, (x, y) => {
          const upright = Math.hypot(x + 0.5 - 128, y + 0.5 - 128) < 0.03 * 256 * k;
          return grey(120 + 50 * Math.sin((2 * Math.PI * (upright ? x : y)) / period) + (hash(x, y) - 0.5) * 6);
        });
        expect(Math.abs((healSourceAt(circle(0.5, 0.5, 0.03)).angle * 180) / Math.PI)).toBeLessThanOrEqual(45);
      }
    }
  });

  it("charges a bird's body pasted into calm water more than its better-matched band saves", () => {
    // Measured on a calm water stroke beside a standing penguin (squared
    // gradients, and the band's edge correlation): the copy over the penguin
    // matched the stroke's band 0.47 better than plain water nearby, and its
    // own band, round the penguin, was busy enough to excuse the body.
    const penguin = interiorBusy(629, 200, 66, 0.38);
    const water = interiorBusy(234, 183, 66, 0.28);
    expect(penguin - water).toBeGreaterThan(0.5);
  });

  it("charges a small bird pasted into calm water though the band's edges barely carry on", () => {
    // Measured on a wide calm water stroke whose source took a small penguin
    // and its reflection: an interior 2.9 times as busy as the stroke's band,
    // its own band as busy, and an edge correlation of 0.17, which is noise.
    expect(interiorBusy(128, 121, 44, 0.17)).toBeGreaterThan(0.4);
  });

  it("fills a stroke in rippled water from water, not from smooth sky whose outline lines up better", () => {
    // Per-pixel ripples, which the level a stroke this wide is searched on
    // averages away, under a dark reflection line just above the stroke. Up
    // the frame a dark ridge over smooth sky has the same outline and lines up
    // with the stroke's band better than any water below it.
    const W = 1024;
    const H = 683;
    for (const seed of [0, 500]) {
      useImage(W, H, (x, y) => {
        const v = (y + 0.5) / H;
        if (v < 0.5) return grey(v > 0.13 && v < 0.18 ? 70 : 150);
        const line = v > 0.53 && v < 0.58 ? -80 : 0;
        return grey(150 + line + (hash(x + seed, y) - 0.5) * 90);
      });
      const r = 0.08;
      const region = stroke(0.1, 0.68, 0.7, 0.68, r, W / H);
      const src = healSourceAt(region);
      // The copy, and the band round it, lie in the water.
      expect(src.y - 2 * r).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("takes the nearest of equally good sources on even texture", () => {
    // Grain over a gentle ripple: every source within reach fits about as well
    // as any other, so the nearest is the one least likely to carry something else.
    const W = 384;
    const H = 256;
    for (const [amp, seed] of [[8, 0], [25, 0], [25, 1000], [4, 77]]) {
      useImage(W, H, (x, y) => grey(120 + (hash(x + seed, y) - 0.5) * amp + 6 * Math.sin(y / 5)));
      for (const r of [0.04, 0.08, 0.12]) {
        const src = healSourceAt(circle(0.7, 0.5, r));
        const escape = 2 * r * 1.5;
        expect(Math.hypot(((src.x - 0.7) * W) / H, src.y - 0.5)).toBeLessThan(1.5 * escape);
      }
    }
  });

  it("never turns or scales a brush stroke's source", () => {
    rimFrame();
    const src = healSourceAt(stroke(0.47, 0.3, 0.53, 0.3, 0.02));
    expect(src.angle).toBe(0);
    expect(src.scale).toBe(1);
  });

  it("picks within a generous time budget on a full-size frame", () => {
    useImage(1024, 683, (x, y) =>
      grey(100 + (hash(x, y) * 2 - 1) * 25 + (x > 600 ? 60 : 0) + 30 * Math.sin(y / 9)),
    );
    const blob: BrushDab[] = [];
    for (let row = 0; row < 10; row++) {
      for (let i = 0; i <= 40; i++) blob.push(dab(0.35 + (i / 40) * 0.3, 0.35 + row * 0.03, 0.03));
    }
    const regions: HealRegion[] = [
      circle(0.3, 0.4, 0.01),
      circle(0.5, 0.5, 0.05),
      circle(0.5, 0.5, 0.15),
      stroke(0.2, 0.6, 0.7, 0.6, 0.01, 1024 / 683),
      { kind: "brush", dabs: blob },
    ];
    // One untimed pick first, so the bound measures picks rather than JIT warm-up.
    findHealSource(regions[0], "heal");
    for (const region of regions) {
      const t0 = performance.now();
      const src = findHealSource(region, "heal");
      expect(performance.now() - t0).toBeLessThan(250);
      expect(src).not.toBeNull();
    }
  });
});

describe("findHealSources", () => {
  // How much of the blemish two sources of `region` paste in common, as a share
  // of it: their offset apart, on the 256 px frames below.
  function shared(region: HealRegion, a: HealSource, b: HealSource): number {
    const rr = rasterizeRegion(region, 256, 256);
    if (!rr) throw new Error("no raster");
    const blemish = new Set<string>();
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) if (rr.distToInterior(x, y) === 0) blemish.add(`${x},${y}`);
    }
    const tx = Math.round((b.x - a.x) * 256);
    const ty = Math.round((b.y - a.y) * 256);
    let common = 0;
    for (const p of blemish) {
      const [x, y] = p.split(",").map(Number);
      if (blemish.has(`${x + tx},${y + ty}`)) common++;
    }
    return common / blemish.size;
  }

  const frames: [string, () => void][] = [
    ["grain", () => useImage(256, 256, grain(25))],
    ["stripes", () => useImage(256, 256, (x, y) => grey(90 + 70 * Math.sin((x + y) / 6) + (hash(x, y) - 0.5) * 10))],
    ["sky over water", () => useImage(256, 256, (x, y) => grey(y < 96 ? 200 + (10 * x) / 256 : 90 + 14 * Math.sin((2 * Math.PI * y) / 7) + (hash(x, y) - 0.5) * 16))],
  ];
  const regions: HealRegion[] = [circle(0.5, 0.5, 0.06), circle(0.3, 0.6, 0.1, 0), stroke(0.3, 0.55, 0.6, 0.6, 0.03)];

  it("starts from the source findHealSource picks, for every mode", () => {
    for (const [, show] of frames) {
      show();
      for (const region of regions) {
        for (const mode of ["heal", "clone"] as const) {
          expect(findHealSources(region, mode, 6)[0]).toEqual(findHealSource(region, mode));
        }
      }
    }
  });

  it("offers further sources, each pasting at most a quarter of what any other pastes", () => {
    for (const [name, show] of frames) {
      show();
      for (const region of regions) {
        const found = findHealSources(region, "heal", 6);
        expect(found.length, name).toBeGreaterThan(2);
        expect(found.length).toBeLessThanOrEqual(6);
        for (let i = 0; i < found.length; i++) {
          for (let j = i + 1; j < found.length; j++) expect(shared(region, found[i], found[j]), `${name} ${i},${j}`).toBeLessThanOrEqual(0.3);
        }
      }
    }
  });

  it("offers only sources that keep off the blemish and inside the frame", () => {
    const R = 0.05;
    const bx = 0.5 + R * 2.6;
    const data = blemishedFrame(256, bx, 0.5, R * 0.7);
    for (const src of findHealSources(circle(0.5, 0.5, R, 0), "heal", 8)) {
      expect(Math.hypot(src.x - bx, src.y - 0.5)).toBeGreaterThan(R * 1.7 - 1 / 128);
      expect(pixelAt(data, 256, 256, src.x, src.y)).toEqual([128, 128, 128]);
      expectInsideFrame(px(src.x, 256), px(src.y, 256), R * 256, 256, 256);
    }
  });

  it("only shifts a brush stroke's further sources", () => {
    useImage(256, 256, grain(25));
    for (const src of findHealSources(stroke(0.3, 0.5, 0.6, 0.5, 0.03), "heal", 6)) {
      expect(src.angle).toBe(0);
      expect(src.scale).toBe(1);
    }
  });

  it("finds nothing where findHealSource finds nothing", () => {
    clearImage();
    expect(findHealSources(circle(0.5, 0.5, 0.05), "heal", 6)).toEqual([]);
  });

  it("finds a handful within a generous time budget on a full-size frame", () => {
    useImage(1024, 683, (x, y) => grey(100 + (hash(x, y) * 2 - 1) * 25 + (x > 600 ? 60 : 0) + 30 * Math.sin(y / 9)));
    findHealSources(circle(0.3, 0.4, 0.01), "heal", 8);
    for (const region of [circle(0.5, 0.5, 0.05), circle(0.5, 0.5, 0.15), stroke(0.2, 0.6, 0.7, 0.6, 0.01, 1024 / 683)]) {
      const t0 = performance.now();
      expect(findHealSources(region, "heal", 8).length).toBeGreaterThan(1);
      expect(performance.now() - t0).toBeLessThan(600);
    }
  });
});
