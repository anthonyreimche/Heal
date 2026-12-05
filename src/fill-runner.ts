// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Where a spot's fills are worked out: in the fill worker (fill-worker.ts),
// which holds its own copy of the search image, or, where the host has no
// workers (the test rig), in this thread, a turn of the event loop later so a
// caller sees the same order of events either way.

import FillWorker from "./fill-worker?worker&inline";
import type { FillReply, FillRequest } from "./fill-protocol";
import { rankedFills } from "./heal-fill";
import type { HealFill } from "./heal-fill";
import type { HealRegion } from "./heal-region";

export interface FillRunner {
  /** The search image, as setHealSourceImage takes it. */
  setImage(data: Uint8ClampedArray, width: number, height: number): void;
  /** rankedFills for `region` on the last image handed over. */
  fills(region: HealRegion): Promise<HealFill[]>;
  dispose(): void;
}

/** Fills worked out in a worker of their own, one request at a time. */
export function workerRunner(): FillRunner {
  const worker = new FillWorker({ name: "Heal fill" });
  const waiting = new Map<number, { resolve: (f: HealFill[]) => void; reject: (e: Error) => void }>();
  let next = 1;
  worker.onmessage = ({ data }: MessageEvent<FillReply>) => {
    const job = waiting.get(data.id);
    if (!job) return;
    waiting.delete(data.id);
    if (data.kind === "fills") job.resolve(data.fills);
    else job.reject(new Error(data.message));
  };
  worker.onerror = (e) => {
    const error = new Error(`The fill worker stopped: ${e.message || "unknown error"}`);
    for (const job of waiting.values()) job.reject(error);
    waiting.clear();
  };
  const send = (request: FillRequest, transfer: Transferable[] = []) => worker.postMessage(request, transfer);
  return {
    setImage(data, width, height) {
      const copy = data.slice();
      send({ kind: "image", data: copy, width, height }, [copy.buffer]);
    },
    fills(region) {
      const id = next++;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        send({ kind: "fill", id, region });
      });
    },
    dispose() {
      worker.terminate();
      waiting.clear();
    },
  };
}

/** Fills worked out in this thread, on the window's own search image. */
export function localRunner(): FillRunner {
  return {
    setImage() {},
    fills: (region) => new Promise((resolve) => setTimeout(() => resolve(rankedFills(region)), 0)),
    dispose() {},
  };
}
