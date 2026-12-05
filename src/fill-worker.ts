// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The fill search's worker: a spot's fills from every seed, worked out off the
// window's thread, so letting go of a spot never holds up a frame. Built
// inline into the bundle (fill-runner.ts), so it starts wherever Heal does.

import { rankedFills } from "./heal-fill";
import { setHealSourceImage } from "./heal-source";
import type { FillReply, FillRequest } from "./fill-protocol";

const reply = (message: FillReply, transfer: Transferable[] = []) => postMessage(message, { transfer });

onmessage = ({ data }: MessageEvent<FillRequest>) => {
  if (data.kind === "image") {
    setHealSourceImage(data.data, data.width, data.height);
    return;
  }
  try {
    const fills = rankedFills(data.region);
    reply({ kind: "fills", id: data.id, fills }, fills.flatMap((f) => [f.offsets.buffer, f.shades.buffer]));
  } catch (e) {
    reply({ kind: "error", id: data.id, message: e instanceof Error ? e.message : String(e) });
  }
};
