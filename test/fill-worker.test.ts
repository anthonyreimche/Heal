// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The fill worker's side of the protocol: it keeps the image it is handed and
// answers a request with rankedFills for it, as the window would work them out.

import { afterEach, describe, expect, it, vi } from "vitest";
import type { FillReply, FillRequest } from "../src/fill-protocol";
import { rankedFills } from "../src/heal-fill";
import { setHealSourceImage } from "../src/heal-source";

function scene(size: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data.fill((Math.floor(i / size) < size / 2 ? 190 : 60) + (i * 7919) % 17, i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  return data;
}

afterEach(() => {
  vi.restoreAllMocks();
  setHealSourceImage(new Uint8ClampedArray(0), 0, 0);
});

describe("the fill worker", () => {
  it("answers a request with the region's fills, cheapest first, on the image it was handed", async () => {
    const sent: FillReply[] = [];
    vi.spyOn(globalThis, "postMessage").mockImplementation((message: unknown) => void sent.push(message as FillReply));
    await import("../src/fill-worker");
    const handle = (data: FillRequest) => (globalThis.onmessage as (e: { data: FillRequest }) => void)({ data });
    const data = scene(96);
    const region = { kind: "circle" as const, x: 0.5, y: 0.5, radius: 0.12, feather: 0.3 };
    handle({ kind: "image", data: data.slice(), width: 96, height: 96 });
    handle({ kind: "fill", id: 7, region });
    expect(sent).toHaveLength(1);
    const reply = sent[0];
    if (reply.kind !== "fills") throw new Error("expected fills");
    expect(reply.id).toBe(7);
    setHealSourceImage(data, 96, 96);
    const here = rankedFills(region);
    expect(reply.fills.map((f) => [f.seed, f.cost])).toEqual(here.map((f) => [f.seed, f.cost]));
    const costs = reply.fills.map((f) => f.cost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
  });
});
