// A filled spot on Safelight's real renderer (run via `npm run test:gpu`): the
// stage's fill draws what fillTaps and fillShade say it does. The same photo
// patched by hand from them, with no spots, develops to the same frame. On a
// photo that doesn't own the fill, the spot draws as its plain heal.

import { describe, expect, it } from "vitest";
import type { DevelopParams, RetouchSpot } from "@/catalog/types";
import type { ProcessingStageContribution } from "@/extensions/types";
import {
  OPEN_PROBE,
  builtinStages,
  floatImage,
  identityParams,
  withRenderer,
  worstDifference,
  type Frame,
} from "@/rendering/webgl/webgl.test-support";
import { FILL_KEY, FILL_OWNER_TEXTURE, STAGE_ID, healStage } from "@ext/stages";
import { decodeFill, encodeFill, ownerTexture } from "@ext/fill-data";
import { fillShade, fillTaps } from "@ext/heal-fill";
import type { HealFill } from "@ext/heal-fill";

const SIZE = 32;
const PHOTO = "photo-1";
const OWNER = `${STAGE_ID}.${FILL_OWNER_TEXTURE}`;

const texel = (x: number, y: number): [number, number, number] => [
  0.1 + 0.6 * (x / (SIZE - 1)),
  0.2 + 0.5 * (y / (SIZE - 1)),
  (x + y) % 2 === 0 ? 0.6 : 0.3,
];
const SOURCE = floatImage(SIZE, SIZE, texel);

const SPOT: RetouchSpot = {
  id: "filled",
  shape: "circle",
  mode: "heal",
  visible: true,
  dstX: 0.5,
  dstY: 0.5,
  srcX: 0.2,
  srcY: 0.2,
  radius: 0.15,
  feather: 0,
  opacity: 100,
};

// A map over the spot on a level the photo's own size: its left half copies
// from 8 texels left, its right half from 8 texels right, whole texels, so
// each copy reads one; its shade lifts the right-hand cells by `shade`.
function fillOf(shade: number): HealFill {
  const mapW = 16;
  const mapH = 16;
  const offsets = Int16Array.from({ length: mapW * mapH * 2 }, (_, i) =>
    i % 2 === 1 ? 0 : Math.floor(i / 2) % mapW < 8 ? -8 : 8,
  );
  const shadeCols = 4;
  const shadeRows = 4;
  const shades = Float32Array.from({ length: shadeCols * shadeRows * 3 }, (_, i) =>
    Math.floor(i / 3) % shadeCols >= 2 ? shade : 0,
  );
  return { levelW: SIZE, levelH: SIZE, mapX: 8, mapY: 8, mapW, mapH, offsets, shadeCols, shadeRows, shades, seed: 1, cost: 0 };
}

/** SPOT carrying `fill`, and the fill as the stage reads it back from there. */
function filledSpot(fill: HealFill): { spot: RetouchSpot; drawn: HealFill } {
  const spot = { ...SPOT, bag: { [FILL_KEY]: encodeFill(fill, SPOT, { photo: PHOTO, look: "", cover: "" }) } };
  return { spot, drawn: decodeFill(spot.bag[FILL_KEY], spot)! };
}

// The stage's sRGB curve and its inverse, as healShift applies a shade to a
// linear source.
const encode = (v: number) => {
  const c = Math.max(v, 0);
  return c < 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
};
const decode = (e: number) => {
  const c = Math.max(e, 0);
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** SOURCE with the spot drawn from `fill` by hand. */
function patchedByHand(fill: HealFill, spot: RetouchSpot = SPOT) {
  return floatImage(SIZE, SIZE, (x, y) => {
    const u = (x + 0.5) / SIZE;
    const v = (y + 0.5) / SIZE;
    if (Math.hypot(u - spot.dstX, v - spot.dstY) >= spot.radius) return texel(x, y);
    const copy = [0, 0, 0];
    for (const t of fillTaps(fill, u, v)) {
      // The stage clamps a copy to the photo's edge.
      const sx = Math.min(SIZE - 1, Math.max(0, Math.round((u + t.x) * SIZE - 0.5)));
      const sy = Math.min(SIZE - 1, Math.max(0, Math.round((v + t.y) * SIZE - 0.5)));
      texel(sx, sy).forEach((c, ch) => (copy[ch] += t.weight * c));
    }
    const shade = fillShade(fill, u, v);
    return [0, 1, 2].map((ch) => decode(encode(copy[ch]) + shade[ch])) as [number, number, number];
  });
}

const stages = (): ProcessingStageContribution[] =>
  builtinStages(3).map((s) => (s.id === STAGE_ID ? { ...healStage(3), extensionId: "safelight.heal" } : s));

// A frame of photo `photo`, which draws the owner texture filed under its id
// as core's frameStageBag names it, with the variants of `held` held.
function frame(
  image: ReturnType<typeof floatImage>,
  params: DevelopParams,
  photo = PHOTO,
  held: readonly string[] = [PHOTO],
): Frame {
  return withRenderer({ stages: stages(), pipeline: OPEN_PROBE, processVersionCap: 3 }, (renderer) => {
    renderer.setImage(image);
    renderer.setParams(params);
    renderer.setStageTextures(Object.fromEntries(held.map((p) => [`${OWNER}#${p}`, ownerTexture(p)])));
    renderer.setContributedParams({ [OWNER]: photo });
    const f = renderer.captureFloatFrame();
    if (!f) throw new Error("no frame");
    return f;
  });
}

const PARAMS = identityParams({ processVersion: 3 });

describe("a filled spot", () => {
  it.each([
    ["unshaded", 0],
    ["shaded", 0.06],
  ])("draws its fill as fillTaps and fillShade say, %s", (_name, shade) => {
    const { spot, drawn: fill } = filledSpot(fillOf(shade));
    const drawn = frame(SOURCE, { ...PARAMS, retouch: [spot] });
    const byHand = frame(patchedByHand(fill), PARAMS);
    expect(worstDifference(drawn, byHand)).toBeLessThan(2e-3);
    // The fill did change the spot.
    expect(worstDifference(drawn, frame(SOURCE, PARAMS))).toBeGreaterThan(0.05);
  });

  it("draws a spot without a fill from its one source, as before", () => {
    const { spot } = filledSpot(fillOf(0));
    const beside = { ...SPOT, id: "plain", dstX: 0.2, dstY: 0.8, srcX: 0.8, srcY: 0.8 };
    const withFilled = frame(SOURCE, { ...PARAMS, retouch: [spot, beside] });
    const alone = frame(SOURCE, { ...PARAMS, retouch: [beside] });
    const inFilled = (x: number, y: number) => Math.hypot((x + 0.5) / SIZE - 0.5, (y + 0.5) / SIZE - 0.5) < 0.16;
    expect(worstDifference(withFilled, alone, inFilled)).toBe(0);
  });

  it("moves a filled spot's fill with it", () => {
    const { spot, drawn } = filledSpot(fillOf(0.06));
    const moved = { ...spot, dstX: spot.dstX - 4 / SIZE };
    const movedFill = decodeFill(moved.bag?.[FILL_KEY], moved)!;
    expect(movedFill.mapX).toBeCloseTo(drawn.mapX - 4, 9);
    const frameMoved = frame(SOURCE, { ...PARAMS, retouch: [moved] });
    const byHand = frame(patchedByHand(movedFill, moved), PARAMS);
    expect(worstDifference(frameMoved, byHand)).toBeLessThan(2e-3);
  });

  it("draws as its plain heal on a photo that doesn't own its fill, or before that photo's key is in", () => {
    const { spot } = filledSpot(fillOf(0.06));
    const plain = frame(SOURCE, { ...PARAMS, retouch: [SPOT] });
    const filled = frame(SOURCE, { ...PARAMS, retouch: [spot] });
    expect(worstDifference(filled, plain)).toBeGreaterThan(0.05);
    expect(worstDifference(frame(SOURCE, { ...PARAMS, retouch: [spot] }, "photo-2", [PHOTO, "photo-2"]), plain)).toBe(0);
    expect(worstDifference(frame(SOURCE, { ...PARAMS, retouch: [spot] }, PHOTO, []), plain)).toBe(0);
  });
});
