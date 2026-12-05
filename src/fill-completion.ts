// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// What a hole in an image should hold, worked out from the rest of it: every
// small patch over the hole made to look like some patch of the image outside
// it, coarse to fine, so the layout is settled where the hole is a few pixels
// across and the detail where it is many (the expectation-maximization image
// completion of Wexler, Shechtman and Irani, with PatchMatch's randomized
// nearest-patch search). The fill reads it to choose what each cell copies;
// nothing of it is drawn.

/** An image and its hole: RGB per pixel, and 1 where the pixel is unknown.
 *  `place` marks pixels to find a source for besides those whose patch
 *  touches the hole (the photo round the hole that a copy is laid over). */
export interface HoleImage {
  w: number;
  h: number;
  rgb: Float32Array;
  hole: Uint8Array;
  place?: Uint8Array;
}

/** The completed image, and per pixel where its patch was found: the source
 *  pixel's x and y, or -1 for a pixel nothing placed. */
export interface Completion {
  image: Float32Array;
  source: Int32Array;
}

// Patches are (2·PATCH + 1) pixels square.
const PATCH = 2;
// Levels halve until no pixel of the hole lies more than this many pixels
// from its edge, so a patch at the coarsest spans the hole and settles what
// lies across it (a thin stroke needs as many halvings as a round spot).
const COARSEST_DEPTH_PX = 3;
const MAX_LEVELS = 6;
// Expectation-maximization rounds per level, coarsest first, and nearest-patch
// passes per round.
const ROUNDS_COARSEST = 6;
const ROUNDS = 3;
const PASSES = 3;
// The share of patches matching better than the one whose cost sets the
// vote's falloff.
const VOTE_QUANTILE = 0.75;
// Random tries per pixel per pass, each in a window half the last.
const MIN_SEARCH_PX = 1;

/** `img` with its hole filled. Deterministic: the same image, hole and `seed`
 *  always give the same result; another seed, another completion. */
export function completeHole(img: HoleImage, seed = 0): Completion {
  const pyramid: HoleImage[] = [img];
  while (pyramid.length < MAX_LEVELS) {
    const top = pyramid[pyramid.length - 1];
    if (holeDepth(top) <= COARSEST_DEPTH_PX || top.w < 4 * (2 * PATCH + 1) || top.h < 4 * (2 * PATCH + 1)) break;
    pyramid.push(halve(top));
  }
  let level = pyramid.length - 1;
  let nnf = randomField(pyramid[level], level + seed * 7919);
  let target = onionFill(pyramid[level]);
  for (;;) {
    const im = pyramid[level];
    const rounds = level === pyramid.length - 1 ? ROUNDS_COARSEST : ROUNDS;
    for (let r = 0; r < rounds; r++) {
      for (let pass = 0; pass < PASSES; pass++) search(im, target, nnf, seed * 7919 + level * 97 + r * 13 + pass);
      target = vote(im, nnf);
    }
    if (level === 0) return { image: target, source: sourceMap(im, nnf) };
    level--;
    nnf = upsampleField(pyramid[level], nnf, pyramid[level + 1], seed);
    target = vote(pyramid[level], nnf);
  }
}

// How deep the hole runs: the most steps, through neighbouring pixels, from
// any of its pixels to the nearest one outside it.
function holeDepth(im: HoleImage): number {
  const depth = new Int32Array(im.w * im.h).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < depth.length; i++) {
    if (!im.hole[i]) {
      depth[i] = 0;
      queue.push(i);
    }
  }
  let deepest = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const x = i % im.w;
    const y = Math.floor(i / im.w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= im.w || ny >= im.h || depth[ny * im.w + nx] >= 0) continue;
      depth[ny * im.w + nx] = depth[i] + 1;
      deepest = Math.max(deepest, depth[i] + 1);
      queue.push(ny * im.w + nx);
    }
  }
  return deepest;
}

// Half the size: means of 2×2 blocks, a block holed if any of it is.
function halve(im: HoleImage): HoleImage {
  const w = Math.floor(im.w / 2);
  const h = Math.floor(im.h / 2);
  const rgb = new Float32Array(w * h * 3);
  const hole = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      let holed = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = (2 * y + dy) * im.w + 2 * x + dx;
          holed |= im.hole[i];
          for (let ch = 0; ch < 3; ch++) rgb[o * 3 + ch] += im.rgb[i * 3 + ch] / 4;
        }
      }
      hole[o] = holed;
    }
  }
  return { w, h, rgb, hole };
}

// The hole filled from its rim inwards, a ring at a time: each pixel takes
// the centre of the patch, clear of the hole, that best matches what is known
// or already filled round it (masked squared difference, every candidate
// tried, which the coarsest level is small enough for). A mean of the rim
// would start the rounds from a smooth blur, which smooth sky then matches
// best and the rounds never leave.
function onionFill(im: HoleImage): Float32Array {
  const out = Float32Array.from(im.rgb);
  const known = Uint8Array.from(im.hole, (v) => (v ? 0 : 1));
  const sources: number[] = [];
  for (let y = PATCH; y < im.h - PATCH; y++) {
    for (let x = PATCH; x < im.w - PATCH; x++) if (sourceOk(im, x, y)) sources.push(x, y);
  }
  if (sources.length === 0) return out;
  for (;;) {
    const ring: number[] = [];
    for (let y = 0; y < im.h; y++) {
      for (let x = 0; x < im.w; x++) {
        if (known[y * im.w + x]) continue;
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) {
          for (let dx = -1; dx <= 1 && !edge; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            edge = nx >= 0 && ny >= 0 && nx < im.w && ny < im.h && known[ny * im.w + nx] === 1;
          }
        }
        if (edge) ring.push(x, y);
      }
    }
    if (ring.length === 0) return out;
    const fills: number[] = [];
    for (let k = 0; k < ring.length; k += 2) {
      const px = ring[k];
      const py = ring[k + 1];
      let best = -1;
      let bestCost = Infinity;
      for (let s = 0; s < sources.length; s += 2) {
        let cost = 0;
        let n = 0;
        for (let dy = -PATCH; dy <= PATCH; dy++) {
          const ty = py + dy;
          if (ty < 0 || ty >= im.h) continue;
          for (let dx = -PATCH; dx <= PATCH; dx++) {
            const tx = px + dx;
            if (tx < 0 || tx >= im.w || !known[ty * im.w + tx]) continue;
            const t = (ty * im.w + tx) * 3;
            const q = ((sources[s + 1] + dy) * im.w + sources[s] + dx) * 3;
            for (let c = 0; c < 3; c++) cost += (out[t + c] - im.rgb[q + c]) ** 2;
            n++;
          }
        }
        if (n > 0 && cost / n < bestCost) {
          bestCost = cost / n;
          best = s;
        }
      }
      fills.push(best);
    }
    for (let k = 0; k < ring.length; k += 2) {
      const o = ring[k + 1] * im.w + ring[k];
      const s = fills[k / 2];
      if (s >= 0) for (let c = 0; c < 3; c++) out[o * 3 + c] = im.rgb[(sources[s + 1] * im.w + sources[s]) * 3 + c];
      known[o] = 1;
    }
  }
}

// A patch centred at (x, y) lies wholly inside the image and off the hole.
function sourceOk(im: HoleImage, x: number, y: number): boolean {
  if (x < PATCH || y < PATCH || x >= im.w - PATCH || y >= im.h - PATCH) return false;
  for (let dy = -PATCH; dy <= PATCH; dy++) {
    for (let dx = -PATCH; dx <= PATCH; dx++) if (im.hole[(y + dy) * im.w + x + dx]) return false;
  }
  return true;
}

// The pixels whose patch touches the hole: the ones the search places.
function targets(im: HoleImage): Int32Array {
  const out: number[] = [];
  for (let y = 0; y < im.h; y++) {
    for (let x = 0; x < im.w; x++) {
      let near = false;
      for (let dy = -PATCH; dy <= PATCH && !near; dy++) {
        for (let dx = -PATCH; dx <= PATCH && !near; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          near = nx >= 0 && ny >= 0 && nx < im.w && ny < im.h && im.hole[ny * im.w + nx] === 1;
        }
      }
      if (near || im.place?.[y * im.w + x]) out.push(x, y);
    }
  }
  return Int32Array.from(out);
}

interface Field {
  im: HoleImage;
  at: Int32Array; // target pixels, x, y pairs
  src: Int32Array; // per target, its source patch centre x, y
  cost: Float64Array;
  valid: Uint8Array; // per pixel: sourceOk
}

function validMap(im: HoleImage): Uint8Array {
  const out = new Uint8Array(im.w * im.h);
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) out[y * im.w + x] = sourceOk(im, x, y) ? 1 : 0;
  return out;
}

// A deterministic stand-in for a random number in [0, 1).
function noise(a: number, b: number, c: number): number {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ Math.imul(c, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

function randomField(im: HoleImage, seed: number): Field {
  const at = targets(im);
  const valid = validMap(im);
  const sources: number[] = [];
  for (let i = 0; i < valid.length; i++) if (valid[i]) sources.push(i);
  const n = at.length / 2;
  const src = new Int32Array(at.length);
  for (let k = 0; k < n; k++) {
    const pick = sources.length === 0 ? 0 : sources[Math.floor(noise(k, seed, 7) * sources.length)];
    src[2 * k] = pick % im.w;
    src[2 * k + 1] = Math.floor(pick / im.w);
  }
  return { im, at, src, cost: new Float64Array(n).fill(Infinity), valid };
}

// How unlike the target's patch at (px, py) the image's at (sx, sy) is, given
// up past `limit`.
function patchCost(im: HoleImage, target: Float32Array, px: number, py: number, sx: number, sy: number, limit: number): number {
  let sum = 0;
  for (let dy = -PATCH; dy <= PATCH; dy++) {
    const ty = py + dy;
    if (ty < 0 || ty >= im.h) continue;
    for (let dx = -PATCH; dx <= PATCH; dx++) {
      const tx = px + dx;
      if (tx < 0 || tx >= im.w) continue;
      const t = (ty * im.w + tx) * 3;
      const s = ((sy + dy) * im.w + sx + dx) * 3;
      const dr = target[t] - im.rgb[s];
      const dg = target[t + 1] - im.rgb[s + 1];
      const db = target[t + 2] - im.rgb[s + 2];
      sum += dr * dr + dg * dg + db * db;
    }
    if (sum >= limit) return sum;
  }
  return sum;
}

// PatchMatch: each target tries its neighbours' sources shifted to it, then
// random sources in shrinking windows round its own; alternate passes scan
// backwards.
function search(im: HoleImage, target: Float32Array, f: Field, seed: number): void {
  const n = f.at.length / 2;
  const index = new Int32Array(im.w * im.h).fill(-1);
  for (let k = 0; k < n; k++) index[f.at[2 * k + 1] * im.w + f.at[2 * k]] = k;
  for (let k = 0; k < n; k++) {
    f.cost[k] = f.valid[f.src[2 * k + 1] * im.w + f.src[2 * k]]
      ? patchCost(im, target, f.at[2 * k], f.at[2 * k + 1], f.src[2 * k], f.src[2 * k + 1], Infinity)
      : Infinity;
  }
  const forward = seed % 2 === 0;
  const tryAt = (k: number, sx: number, sy: number) => {
    if (sx < 0 || sy < 0 || sx >= im.w || sy >= im.h || !f.valid[sy * im.w + sx]) return;
    const c = patchCost(im, target, f.at[2 * k], f.at[2 * k + 1], sx, sy, f.cost[k]);
    if (c < f.cost[k]) {
      f.cost[k] = c;
      f.src[2 * k] = sx;
      f.src[2 * k + 1] = sy;
    }
  };
  const step = forward ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const k = forward ? i : n - 1 - i;
    const x = f.at[2 * k];
    const y = f.at[2 * k + 1];
    for (const [dx, dy] of [[-step, 0], [0, -step]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= im.w || ny >= im.h) continue;
      const j = index[ny * im.w + nx];
      if (j < 0) continue;
      tryAt(k, f.src[2 * j] - dx, f.src[2 * j + 1] - dy);
    }
    // The pixel's own patch, where it is clear of the hole: the photo as it
    // was is the best copy of itself.
    tryAt(k, x, y);
    let radius = Math.max(im.w, im.h);
    let t = 0;
    while (radius >= MIN_SEARCH_PX) {
      const rx = Math.round((noise(k, seed, t * 2) * 2 - 1) * radius);
      const ry = Math.round((noise(k, seed, t * 2 + 1) * 2 - 1) * radius);
      tryAt(k, f.src[2 * k] + rx, f.src[2 * k + 1] + ry);
      radius /= 2;
      t++;
    }
  }
}

// Each hole pixel the mean of what every patch over it brings, a patch that
// matches its place well counting for more (exp(-cost / 2σ²), σ² the cost of
// the patch at VOTE_QUANTILE): averaging a poor match in with good ones is
// what blurs a completion. The rest is kept.
function vote(im: HoleImage, f: Field): Float32Array {
  const out = Float32Array.from(im.rgb);
  const acc = new Float64Array(im.w * im.h * 3);
  const wsum = new Float64Array(im.w * im.h);
  const n = f.at.length / 2;
  const known = Array.from(f.cost).filter(Number.isFinite).sort((a, b) => a - b);
  const sigma2 = Math.max(1, known.length === 0 ? 1 : known[Math.floor(known.length * VOTE_QUANTILE)]);
  for (let k = 0; k < n; k++) {
    const weight = Number.isFinite(f.cost[k]) ? Math.exp(-f.cost[k] / (2 * sigma2)) : 1e-6;
    const px = f.at[2 * k];
    const py = f.at[2 * k + 1];
    const sx = f.src[2 * k];
    const sy = f.src[2 * k + 1];
    if (!f.valid[sy * im.w + sx]) continue;
    for (let dy = -PATCH; dy <= PATCH; dy++) {
      for (let dx = -PATCH; dx <= PATCH; dx++) {
        const tx = px + dx;
        const ty = py + dy;
        if (tx < 0 || ty < 0 || tx >= im.w || ty >= im.h) continue;
        const o = ty * im.w + tx;
        if (!im.hole[o]) continue;
        const s = ((sy + dy) * im.w + sx + dx) * 3;
        for (let ch = 0; ch < 3; ch++) acc[o * 3 + ch] += weight * im.rgb[s + ch];
        wsum[o] += weight;
      }
    }
  }
  for (let o = 0; o < wsum.length; o++) {
    if (!im.hole[o] || wsum[o] === 0) continue;
    for (let ch = 0; ch < 3; ch++) out[o * 3 + ch] = acc[o * 3 + ch] / wsum[o];
  }
  return out;
}

// A coarse field carried to the next finer level: each target takes its
// coarse pixel's source, doubled and moved by its place in that pixel.
function upsampleField(fine: HoleImage, coarse: Field, coarseIm: HoleImage, seed: number): Field {
  const f = randomField(fine, 991 + seed * 7919);
  const index = new Int32Array(coarseIm.w * coarseIm.h).fill(-1);
  for (let k = 0; k < coarse.at.length / 2; k++) index[coarse.at[2 * k + 1] * coarseIm.w + coarse.at[2 * k]] = k;
  for (let k = 0; k < f.at.length / 2; k++) {
    const x = f.at[2 * k];
    const y = f.at[2 * k + 1];
    const cx = Math.min(coarseIm.w - 1, x >> 1);
    const cy = Math.min(coarseIm.h - 1, y >> 1);
    const j = index[cy * coarseIm.w + cx];
    if (j < 0) continue;
    const sx = 2 * coarse.src[2 * j] + (x - 2 * cx);
    const sy = 2 * coarse.src[2 * j + 1] + (y - 2 * cy);
    if (sx >= 0 && sy >= 0 && sx < fine.w && sy < fine.h && f.valid[sy * fine.w + sx]) {
      f.src[2 * k] = sx;
      f.src[2 * k + 1] = sy;
    }
  }
  return f;
}

function sourceMap(im: HoleImage, f: Field): Int32Array {
  const out = new Int32Array(im.w * im.h * 2).fill(-1);
  for (let k = 0; k < f.at.length / 2; k++) {
    const o = f.at[2 * k + 1] * im.w + f.at[2 * k];
    if (!f.valid[f.src[2 * k + 1] * im.w + f.src[2 * k]]) continue;
    out[2 * o] = f.src[2 * k];
    out[2 * o + 1] = f.src[2 * k + 1];
  }
  return out;
}
