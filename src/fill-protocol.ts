// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// What the window and the fill worker (fill-worker.ts) say to each other.

import type { HealFill } from "./heal-fill";
import type { HealRegion } from "./heal-region";

export type FillRequest =
  /** The search image, a copy of the window's (setHealSourceImage). */
  | { kind: "image"; data: Uint8ClampedArray; width: number; height: number }
  | { kind: "fill"; id: number; region: HealRegion };

export type FillReply =
  /** rankedFills for the request's region. */
  | { kind: "fills"; id: number; fills: HealFill[] }
  | { kind: "error"; id: number; message: string };
