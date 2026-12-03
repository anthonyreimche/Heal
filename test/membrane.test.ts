// A heal spot's membrane correction: the boundary mismatch between the spot's
// surroundings and the source's, spread across the spot. Read from single
// texels with weights that peak on the boundary, one noisy texel took over the
// edge of the spot and left coloured blotches there. Each boundary point is now
// a small footprint of texels clear of the spot, and no texel may carry more
// than a small share of the correction anywhere the spot draws.

import { describe, expect, it } from "vitest";
import { MEMBRANE, healStage, membraneTaps, membraneWeight } from "../src/stages";

/** The largest share of the correction one texel carries at (qx, qy), aspect
 *  space about the spot's centre. */
function texelShare(qx: number, qy: number, radius: number): number {
  const points = membraneTaps(radius);
  const weights = points.map((p) => membraneWeight(Math.hypot(qx - p.x, qy - p.y), radius));
  const sum = weights.reduce((a, b) => a + b, 0);
  return Math.max(...weights) / sum / MEMBRANE.taps.length;
}

describe("the membrane correction", () => {
  it("lets no texel carry more than a small share of it, anywhere a feathered spot draws", () => {
    const radius = 0.05;
    let worst = 0;
    // Out to twice the radius: a spot feathered all the way draws that far.
    for (let i = -40; i <= 40; i++) {
      for (let j = -40; j <= 40; j++) {
        const qx = (i / 20) * radius;
        const qy = (j / 20) * radius;
        if (Math.hypot(qx, qy) >= 2 * radius) continue;
        worst = Math.max(worst, texelShare(qx, qy, radius));
      }
    }
    expect(worst).toBeLessThan(0.08);
  });

  it("reads the surroundings clear of the spot, from footprints spread round it", () => {
    const radius = 0.05;
    const points = membraneTaps(radius);
    expect(points).toHaveLength(MEMBRANE.points);
    for (const p of points) expect(Math.hypot(p.x, p.y)).toBeGreaterThan(radius);
    for (const [tx, ty] of MEMBRANE.taps) {
      for (const p of points) {
        expect(Math.hypot(p.x + tx * MEMBRANE.spread * radius, p.y + ty * MEMBRANE.spread * radius)).toBeGreaterThan(radius);
      }
    }
  });

  it("draws line 3's correction from those footprints and weights, flooring the recolour at black", () => {
    const helpers = healStage(3).helpers ?? "";
    expect(helpers).toContain(`const int kHealRingPoints = ${MEMBRANE.points};`);
    expect(helpers).toContain(`const int kHealTaps = ${MEMBRANE.taps.length};`);
    expect(helpers).toContain(`${MEMBRANE.ring.toFixed(2)}`);
    expect(helpers).toContain(`${(MEMBRANE.soften * MEMBRANE.soften).toFixed(4)}`);
    // A recolour may darken a channel to black, never past it.
    expect(helpers).toContain("max(s + corr, min(s, vec3(0.0)))");
  });

  it("adds a flat recolour on the sRGB encoding it was measured on, not to a linear source's values", () => {
    // The search measures a stroke's recolour, and a spot's with the membrane
    // off, on sourcePixels: 8-bit sRGB. Added to a linear source as it stands,
    // the shadows took the whole offset and went black, or rose to a grey haze.
    const helpers = healStage(3).helpers ?? "";
    expect(helpers).toContain("vec3 healShift(vec3 s, vec3 corr)");
    expect(helpers).toContain("uLinear ? healDecode(healEncode(s) + corr)");
    expect(helpers).toContain("1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055");
    expect(helpers).toContain("pow((c + 0.055) / 1.055, vec3(2.4))");
    expect(helpers).toContain("healShift(tapped, uRetouchTint[i].rgb)");
    // The membrane is read off the source itself, so it adds as it stands.
    expect(helpers).toContain("? healRecolour(tapped, membraneCorrection(dst, src, tc, radius, uv))");
    expect(helpers).toContain(": healShift(tapped, uSpotTint[i].rgb)");
  });

  it("leaves the frozen lines' text as it was", () => {
    for (const line of [1, 2] as const) {
      const helpers = healStage(line).helpers ?? "";
      expect(helpers).not.toContain("kHealTaps");
      expect(helpers).toContain("float w = 1.0 / (dist * dist);");
    }
  });
});
