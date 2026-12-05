// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The spots, as the develop program draws them. Until Safelight 3.2.0 they were
// core's own. main() patches the source it samples with
// `src = applyRetouch(srcUv, src);`, and the patch pass bakes a patched copy of
// the whole source the frame then develops from; this stage declares that
// function, its uniforms and the brush atlas at the program's retouch anchor,
// and writes nothing into main() itself. While this extension is away core's
// stand-in returns the source as it is.

import type { ProcessingStageContribution, RetouchSpot, UniformDeclaration } from "./safelight";
import { FILL_HEAD_TEXELS, FILL_TEX_WIDTH, fillBlock, fillTexture } from "./fill-data";
import { FILL_SHADE_CELL } from "./heal-fill";

/** A release line: the process version its stage text was written for, and
 *  the extension's major version. */
export type Line = 1 | 2 | 3;

export const STAGE_ID = "safelight.heal.retouch";

/** The key, in a spot's bag, of its fill (fill-data.ts). */
export const FILL_KEY = `${STAGE_ID}.fill`;

/** The per-photo texture holding the owner key of the photo drawn (fill-data.ts). */
export const FILL_OWNER_TEXTURE = "uFillOwner";

/** Heal's spots: declarations only, at the retouch anchor, for main()'s
 *  `src = applyRetouch(srcUv, src);` and the patch pass. Line 1 clips a heal's
 *  recoloured source to [0, 1]; later lines keep a linear source's range. */
const healSourceColour = (line: Line): string =>
  line === 1
    ? "clamp(textureLod(uImage, sUv, 0.0).rgb + corr, 0.0, 1.0);"
    : `textureLod(uImage, sUv, 0.0).rgb + corr;
    // A display-encoded source holds nothing outside [0, 1], and its decode
    // (srgbToLinear) is undefined below -0.055, which the correction can reach.
    if (!uLinear) srcCol = clamp(srcCol, 0.0, 1.0);`;

// Lines 1 and 2 are frozen: photos developed on them keep drawing as they did.
const frozenHelpers = (line: Line): string => `// ---- Retouch: spot heal / clone -------------------------------------------
// Closed-form gradient-domain (membrane) correction for a heal spot. Samples the
// boundary mismatch (destination - source) just outside the disc and interpolates
// it across the interior with inverse-distance (Shepard) weights — a smooth
// low-frequency field that makes the copied source meet its surroundings
// seamlessly even across a tone gradient. This is the per-pixel generalisation of
// the single mean-colour offset carried in uSpotTint. Both terms sample uImage so
// the correction stays in source space (it is added to the source patch, then the
// whole patched image is developed downstream — matching the flat-tint path).
vec3 membraneCorrection(vec2 dst, vec2 src, vec4 tc, float radius, vec2 uv) {
  vec2 q = vec2((uv.x - dst.x) * uImageAspect, uv.y - dst.y); // pixel in aspect space
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  const int N = 16;
  for (int k = 0; k < N; k++) {
    float a = (float(k) + 0.5) / float(N) * 6.2831853;
    vec2 e = vec2(cos(a), sin(a)) * radius * 1.04;       // boundary point (aspect space)
    vec2 dUv = clamp(dst + vec2(e.x / uImageAspect, e.y), 0.0, 1.0);
    // Same inverse rotate+scale the patch fetch uses, so the source boundary point
    // corresponds to the same place in the copied texture.
    float rx = (tc.x * e.x + tc.y * e.y) * tc.z;
    float ry = (-tc.y * e.x + tc.x * e.y) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Explicit LOD: this runs in divergent control flow (inside the per-spot
    // branch), where auto-LOD derivatives are undefined and sample wrong mips.
    vec3 delta = textureLod(uImage, dUv, 0.0).rgb - textureLod(uImage, sUv, 0.0).rgb;
    float dist = length(q - e) + 1e-3;
    float w = 1.0 / (dist * dist);                        // mean-value-style weighting
    acc += delta * w;
    wsum += w;
  }
  return acc / max(wsum, 1e-4);
}

vec3 applyRetouch(vec2 uv, vec3 base) {
  vec3 c = base;
  for (int i = 0; i < MAX_SPOTS; i++) {
    if (i >= uSpotCount) break;
    vec4 a = uSpotA[i];
    vec4 b = uSpotB[i];
    vec2 dst = a.xy;
    vec2 src = a.zw;                  // source-patch centre
    vec4 tc = uSpotC[i];             // cosA, sinA, 1/scale
    float radius = max(b.x, 1e-4);
    float feather = b.y;
    float opacity = b.z;
    // Offset from the spot centre in image-height units (aspect-corrected so the
    // disc stays round on screen).
    float dx = (uv.x - dst.x) * uImageAspect;
    float dy = uv.y - dst.y;
    float dist = length(vec2(dx, dy));
    // The marked radius is fully replaced, so the blemish is removed outright;
    // feather softens the seam by fading out *beyond* the radius rather than
    // carving into the core (which only made the blemish go lighter, not gone).
    // feather=0 -> hard edge; feather=1 -> blend out to 2x the radius.
    float edge = radius * (1.0 + feather);
    if (dist >= edge) continue;
    float w = opacity * (1.0 - smoothstep(radius, edge, dist));
    if (w <= 0.0) continue;
    // Fetch the source with the inverse rotation+scale, so the patch lands
    // rotated by +angle and scaled by +scale to match the surrounding texture.
    float rx = (tc.x * dx + tc.y * dy) * tc.z;
    float ry = (-tc.y * dx + tc.x * dy) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Recolour toward the destination's surroundings so the seam disappears. Heal
    // spots (b.w > 0.5) use the per-pixel gradient-domain membrane; clone spots —
    // and the membrane A/B toggle when off — fall back to the flat mean offset.
    vec3 corr = (uMembraneHeal && b.w > 0.5)
      ? membraneCorrection(dst, src, tc, radius, uv)
      : uSpotTint[i].rgb;
    vec3 srcCol = ${healSourceColour(line)}
    c = mix(c, srcCol, w);
  }
  // Brush-shaped retouch: painted coverage from the atlas, one source offset each.
  if (uRetouchCount > 0) {
    vec4 rcov = texture(uRetouchTex, uv);
    for (int i = 0; i < MAX_RBRUSH; i++) {
      if (i >= uRetouchCount) break;
      int ch = uRetouchCh[i];
      float cov = ch == 0 ? rcov.r : (ch == 1 ? rcov.g : (ch == 2 ? rcov.b : rcov.a));
      vec4 rd = uRetouchData[i];
      float w = cov * rd.z;
      if (w <= 0.0) continue;
      vec2 sUv = clamp(uv + rd.xy, 0.0, 1.0);
      vec3 srcCol = texture(uImage, sUv).rgb;
      c = mix(c, srcCol, w);
    }
  }
  return c;
}`;

/** Line 3's membrane: `points` footprints round the spot at `ring` radii, each
 *  the mean of `taps` texels `spread` radii apart (a texel and a half at least,
 *  so each tap is a texel of its own), weighted by 1 / (d² + (soften·radius)²).
 *  A single texel, weighted by 1 / d², took over the spot's edge wherever a
 *  boundary point sat beside it, and a noisy one left a coloured blotch. */
export const MEMBRANE = {
  points: 16,
  ring: 1.15,
  spread: 0.08,
  soften: 0.5,
  taps: [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const,
};

/** A footprint's weight at distance `d` from the point it sits on (aspect space). */
export const membraneWeight = (d: number, radius: number): number =>
  1 / (d * d + (MEMBRANE.soften * radius) ** 2);

/** The footprints' centres about the spot's centre (aspect space), for a spot
 *  large enough that the texel floor on the spread doesn't move them out. */
export const membraneTaps = (radius: number): { x: number; y: number }[] =>
  Array.from({ length: MEMBRANE.points }, (_, k) => {
    const a = ((k + 0.5) / MEMBRANE.points) * 2 * Math.PI;
    return { x: Math.cos(a) * radius * MEMBRANE.ring, y: Math.sin(a) * radius * MEMBRANE.ring };
  });

const tapList = MEMBRANE.taps.map(([x, y]) => `vec2(${x.toFixed(1)}, ${y.toFixed(1)})`).join(", ");

// Line 3: the membrane reads footprints clear of the spot, and a stroke heal is
// recoloured as a circle heal is.
const line3Helpers = (): string => `// ---- Retouch: spot heal / clone -------------------------------------------
const int kHealRingPoints = ${MEMBRANE.points};
const int kHealTaps = ${MEMBRANE.taps.length};
const vec2 kHealTap[kHealTaps] = vec2[kHealTaps](${tapList});

// A heal's recoloured source. The correction may darken a channel to black but
// not past it, where a linear source holds nothing; a display-encoded source
// holds nothing outside [0, 1], and its decode is undefined below -0.055.
vec3 healRecolour(vec3 s, vec3 corr) {
  vec3 r = max(s + corr, min(s, vec3(0.0)));
  return uLinear ? r : clamp(r, 0.0, 1.0);
}

// The sRGB curve and its inverse, floored at black.
vec3 healEncode(vec3 v) {
  vec3 c = max(v, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
vec3 healDecode(vec3 e) {
  vec3 c = max(e, vec3(0.0));
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

// A heal's source under a flat recolour. The search measured it on the 8-bit
// sRGB search image, so a linear source takes it on that encoding: added to
// linear values, a shadow took the whole offset and went black or grey.
vec3 healShift(vec3 s, vec3 corr) {
  return uLinear ? healDecode(healEncode(s) + corr) : clamp(s + corr, 0.0, 1.0);
}

// ---- Fill from surroundings (heal-fill.ts, laid out as fill-data.ts) --------
// A spot whose fill starts at a block of uFillTex draws from it: per pixel of
// a map laid over the spot, the offset its copy comes from (blended between
// the four map pixels about it, a place two share read once), and a colour
// shift blended between coarse cells. It draws only on the photo it was
// worked out for, whose owner key uFillOwner holds; elsewhere the spot heals
// from its one source.
const highp int kFillTexWidth = ${FILL_TEX_WIDTH};
const highp int kFillHead = ${FILL_HEAD_TEXELS};
const float kFillShadeCell = ${FILL_SHADE_CELL.toFixed(1)};

vec4 fillTexel(highp int i) {
  return texelFetch(uFillTex, ivec2(i - (i / kFillTexWidth) * kFillTexWidth, i / kFillTexWidth), 0);
}

// Map pixel (x, y), clamped to the map: its copy's offset, level pixels.
vec2 fillOffset(highp int base, highp int w, highp int h, highp int x, highp int y) {
  highp int i = clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1);
  vec4 t = fillTexel(base + kFillHead + i / 2);
  return i - (i / 2) * 2 == 0 ? t.xy : t.zw;
}

vec3 fillTap(vec2 uv, vec2 offset, vec2 level) {
  return textureLod(uImage, clamp(uv + offset / level, 0.0, 1.0), 0.0).rgb;
}

vec2 fillOwner() {
  return texelFetch(uFillOwner, ivec2(0), 0).xy;
}

// The fill whose block starts at base, drawn at uv for a spot anchored at
// anchor, alpha 1; alpha 0 when the photo doesn't own it.
vec4 fillDraw(highp int base, vec2 anchor, vec2 uv) {
  vec4 cells = fillTexel(base + 1);
  if (any(greaterThan(abs(cells.zw - fillOwner()), vec2(0.5)))) return vec4(0.0);
  vec4 size = fillTexel(base);
  vec4 at = fillTexel(base + 2);
  highp int w = int(size.x);
  highp int h = int(size.y);
  vec2 m = (uv - anchor) * size.zw - (at.xy + at.zw);
  vec2 i0 = floor(m);
  vec2 f = m - i0;
  highp int x = int(i0.x);
  highp int y = int(i0.y);
  vec2 o00 = fillOffset(base, w, h, x, y);
  vec2 o10 = fillOffset(base, w, h, x + 1, y);
  vec2 o01 = fillOffset(base, w, h, x, y + 1);
  vec2 o11 = fillOffset(base, w, h, x + 1, y + 1);
  float w00 = (1.0 - f.x) * (1.0 - f.y);
  float w10 = f.x * (1.0 - f.y);
  float w01 = (1.0 - f.x) * f.y;
  float w11 = f.x * f.y;
  if (o10 == o00) { w00 += w10; w10 = 0.0; }
  if (o01 == o00) { w00 += w01; w01 = 0.0; } else if (o01 == o10) { w10 += w01; w01 = 0.0; }
  if (o11 == o00) { w00 += w11; w11 = 0.0; }
  else if (o11 == o10) { w10 += w11; w11 = 0.0; }
  else if (o11 == o01) { w01 += w11; w11 = 0.0; }
  vec3 copy = vec3(0.0);
  if (w00 > 0.0) copy += w00 * fillTap(uv, o00, size.zw);
  if (w10 > 0.0) copy += w10 * fillTap(uv, o10, size.zw);
  if (w01 > 0.0) copy += w01 * fillTap(uv, o01, size.zw);
  if (w11 > 0.0) copy += w11 * fillTap(uv, o11, size.zw);
  // The shade cells, one texel each after the offsets, bilinear between centres.
  highp int shades = base + kFillHead + (w * h + 1) / 2;
  highp int cols = int(cells.x);
  highp int rows = int(cells.y);
  vec2 g = (m - (kFillShadeCell - 1.0) * 0.5) / kFillShadeCell;
  vec2 g0 = floor(g);
  vec2 gf = g - g0;
  highp int cx0 = clamp(int(g0.x), 0, cols - 1);
  highp int cx1 = clamp(int(g0.x) + 1, 0, cols - 1);
  highp int cy0 = clamp(int(g0.y), 0, rows - 1);
  highp int cy1 = clamp(int(g0.y) + 1, 0, rows - 1);
  vec3 shade = mix(
    mix(fillTexel(shades + cy0 * cols + cx0).rgb, fillTexel(shades + cy0 * cols + cx1).rgb, gf.x),
    mix(fillTexel(shades + cy1 * cols + cx0).rgb, fillTexel(shades + cy1 * cols + cx1).rgb, gf.x),
    gf.y);
  return vec4(healShift(copy, shade), 1.0);
}

// Closed-form gradient-domain (membrane) correction for a heal spot: the
// boundary mismatch (destination - source) round the disc, interpolated across
// it with softened inverse-distance weights. Both terms sample uImage, so the
// correction stays in source space.
vec3 membraneCorrection(vec2 dst, vec2 src, vec4 tc, float radius, vec2 uv) {
  vec2 q = vec2((uv.x - dst.x) * uImageAspect, uv.y - dst.y);
  float spread = max(radius * ${MEMBRANE.spread.toFixed(2)}, 1.5 / float(textureSize(uImage, 0).y));
  // Every tap stays outside the disc, however few texels the spot spans.
  float ring = max(radius * ${MEMBRANE.ring.toFixed(2)}, radius + spread * 1.5);
  float soften2 = radius * radius * ${(MEMBRANE.soften * MEMBRANE.soften).toFixed(4)};
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int k = 0; k < kHealRingPoints; k++) {
    float a = (float(k) + 0.5) / float(kHealRingPoints) * 6.2831853;
    vec2 e = vec2(cos(a), sin(a)) * ring;
    vec3 delta = vec3(0.0);
    for (int t = 0; t < kHealTaps; t++) {
      vec2 p = e + kHealTap[t] * spread;
      vec2 dUv = clamp(dst + vec2(p.x / uImageAspect, p.y), 0.0, 1.0);
      // The patch fetch's inverse rotate and scale, so the source tap is the
      // same place in the copied texture.
      float rx = (tc.x * p.x + tc.y * p.y) * tc.z;
      float ry = (-tc.y * p.x + tc.x * p.y) * tc.z;
      vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
      // Explicit LOD: divergent control flow leaves auto-LOD derivatives undefined.
      delta += textureLod(uImage, dUv, 0.0).rgb - textureLod(uImage, sUv, 0.0).rgb;
    }
    vec2 d = q - e;
    float w = 1.0 / (dot(d, d) + soften2);
    acc += delta * (w / float(kHealTaps));
    wsum += w;
  }
  return acc / max(wsum, 1e-8);
}

vec3 applyRetouch(vec2 uv, vec3 base) {
  vec3 c = base;
  for (int i = 0; i < MAX_SPOTS; i++) {
    if (i >= uSpotCount) break;
    vec4 a = uSpotA[i];
    vec4 b = uSpotB[i];
    vec2 dst = a.xy;
    vec2 src = a.zw;
    vec4 tc = uSpotC[i];             // cosA, sinA, 1/scale
    float radius = max(b.x, 1e-4);
    float feather = b.y;
    float opacity = b.z;
    // Aspect-corrected, so the disc stays round on screen.
    float dx = (uv.x - dst.x) * uImageAspect;
    float dy = uv.y - dst.y;
    float dist = length(vec2(dx, dy));
    // The marked radius is replaced outright; feather fades out beyond it, to
    // twice the radius at feather 1.
    float edge = radius * (1.0 + feather);
    if (dist >= edge) continue;
    float w = opacity * (1.0 - smoothstep(radius, edge, dist));
    if (w <= 0.0) continue;
    highp int fill = int(tc.w) - 1;
    if (fill >= 0) {
      vec4 filled = fillDraw(fill, dst, uv);
      if (filled.a > 0.5) {
        c = mix(c, filled.rgb, w);
        continue;
      }
    }
    float rx = (tc.x * dx + tc.y * dy) * tc.z;
    float ry = (-tc.y * dx + tc.x * dy) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Heal spots (b.w > 0.5) take the membrane; clones, and heals with the
    // membrane toggled off, the flat mean offset (zero for a clone).
    vec3 tapped = textureLod(uImage, sUv, 0.0).rgb;
    vec3 healed = (uMembraneHeal && b.w > 0.5)
      ? healRecolour(tapped, membraneCorrection(dst, src, tc, radius, uv))
      : healShift(tapped, uSpotTint[i].rgb);
    c = mix(c, healed, w);
  }
  // Brush strokes: painted coverage from the atlas, one source offset and one
  // flat recolour each (zero for a clone).
  if (uRetouchCount > 0) {
    vec4 rcov = texture(uRetouchTex, uv);
    for (int i = 0; i < MAX_RBRUSH; i++) {
      if (i >= uRetouchCount) break;
      int ch = uRetouchCh[i];
      float cov = ch == 0 ? rcov.r : (ch == 1 ? rcov.g : (ch == 2 ? rcov.b : rcov.a));
      vec4 rd = uRetouchData[i];
      float w = cov * rd.z;
      if (w <= 0.0) continue;
      vec4 rf = uRetouchFill[i];
      highp int fill = int(rf.x) - 1;
      if (fill >= 0) {
        vec4 filled = fillDraw(fill, rf.yz, uv);
        if (filled.a > 0.5) {
          c = mix(c, filled.rgb, w);
          continue;
        }
      }
      vec2 sUv = clamp(uv + rd.xy, 0.0, 1.0);
      vec3 tapped = textureLod(uImage, sUv, 0.0).rgb;
      c = mix(c, healShift(tapped, uRetouchTint[i].rgb), w);
    }
  }
  return c;
}`;

const healHelpers = (line: Line): string => (line === 3 ? line3Helpers() : frozenHelpers(line));

/** The most circle spots and brush strokes the program draws. */
export const MAX_SPOTS = 32;
export const MAX_RBRUSH = 4;

const spotArray = (key: string, size: string, length: number): UniformDeclaration => ({
  key,
  glslType: "vec4",
  length,
  size,
  default: new Array(length * 4).fill(0),
});

/** `rows` of four flattened, then zero-filled to `length` rows. */
const rowsOf = (rows: number[][], length: number): number[] =>
  [...rows.flat(), ...new Array((length - rows.length) * 4).fill(0)];

/** The stage of release line `line`. */
export const healStage = (line: Line): ProcessingStageContribution => ({
  id: STAGE_ID,
  name: "Heal",
  phase: "geometry",
  anchor: "retouch",
  glsl: "",
  helpers: healHelpers(line),
  defines: { MAX_SPOTS, MAX_RBRUSH },
  uniforms: [
    { key: "uSpotCount", glslType: "int", default: 0 },
    spotArray("uSpotA", "MAX_SPOTS", MAX_SPOTS),
    spotArray("uSpotB", "MAX_SPOTS", MAX_SPOTS),
    spotArray("uSpotC", "MAX_SPOTS", MAX_SPOTS),
    spotArray("uSpotTint", "MAX_SPOTS", MAX_SPOTS),
    { key: "uRetouchCount", glslType: "int", default: 0 },
    { key: "uRetouchCh", glslType: "int", length: MAX_RBRUSH, size: "MAX_RBRUSH", default: [0, 0, 0, 0] },
    spotArray("uRetouchData", "MAX_RBRUSH", MAX_RBRUSH),
    { key: "uMembraneHeal", glslType: "bool", default: true },
    ...(line === 3
      ? [
          spotArray("uRetouchTint", "MAX_RBRUSH", MAX_RBRUSH),
          // Per stroke: its fill's start in uFillTex plus one (0 for none),
          // and its anchor.
          spotArray("uRetouchFill", "MAX_RBRUSH", MAX_RBRUSH),
          // Changes with the fills, so the patched source is drawn again
          // when only a fill does: the patch is signed by uniforms alone.
          { key: "uFillVersion", glslType: "float", default: 0 } as const,
        ]
      : []),
  ],
  textures: [
    { key: "uRetouchTex", kind: "atlas" },
    ...(line === 3
      ? [
          { key: "uFillTex", kind: "photo" } as const,
          { key: FILL_OWNER_TEXTURE, kind: "dynamic", perPhoto: true, format: "rgba16f" } as const,
        ]
      : []),
  ],
  patch: { active: ["uSpotCount", "uRetouchCount"] },
  derive: ({ retouch }) => {
    const shown = retouch.filter((s) => s.visible !== false);
    const circles = shown.filter((s) => s.shape !== "brush").slice(0, MAX_SPOTS);
    const brushes = shown
      .flatMap((s) => (s.shape === "brush" && s.dabs && s.dabs.length > 0 ? [{ ...s, dabs: s.dabs }] : []))
      .slice(0, MAX_RBRUSH);
    const tint = (s: RetouchSpot, v: number | undefined) => (s.mode === "clone" ? 0 : (v ?? 0));
    // Line 3 draws each spot's fill, filed in its bag; the frozen lines none.
    const fills = line === 3 ? fillTexture([...circles, ...brushes].map((s) => fillBlock(s.bag?.[FILL_KEY]))) : null;
    const startOf = (i: number) => fills?.starts[i] ?? 0;
    return {
      uSpotCount: circles.length,
      uSpotA: rowsOf(circles.map((s) => [s.dstX, s.dstY, s.srcX, s.srcY]), MAX_SPOTS),
      uSpotB: rowsOf(
        circles.map((s) => [s.radius, s.feather / 100, s.opacity / 100, s.mode === "clone" ? 0 : 1]),
        MAX_SPOTS,
      ),
      uSpotC: rowsOf(
        circles.map((s, i) => [Math.cos(s.angle ?? 0), Math.sin(s.angle ?? 0), 1 / (s.scale || 1), startOf(i)]),
        MAX_SPOTS,
      ),
      uSpotTint: rowsOf(
        circles.map((s) => [tint(s, s.recolorR), tint(s, s.recolorG), tint(s, s.recolorB), 0]),
        MAX_SPOTS,
      ),
      uRetouchCount: brushes.length,
      uRetouchCh: [0, 1, 2, 3],
      uRetouchData: rowsOf(
        brushes.map((s) => [s.srcX - s.dstX, s.srcY - s.dstY, s.opacity / 100, 0]),
        MAX_RBRUSH,
      ),
      uRetouchTex: brushes.map((s) => ({ id: s.id, dabs: s.dabs })),
      ...(fills && {
        uRetouchTint: rowsOf(
          brushes.map((s) => [tint(s, s.recolorR), tint(s, s.recolorG), tint(s, s.recolorB), 0]),
          MAX_RBRUSH,
        ),
        uRetouchFill: rowsOf(
          brushes.map((s, i) => [startOf(circles.length + i), s.dstX, s.dstY, 0]),
          MAX_RBRUSH,
        ),
        // Whole numbers below 2^24, which a float uniform keeps.
        uFillVersion: fills.texture.version % 0x1000000,
        uFillTex: fills.texture,
      }),
    };
  },
});
