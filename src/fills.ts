// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// A spot's fill as part of its edit: filed in the spot's bag (fill-data.ts),
// so it undoes, copies and syncs with the spot. Fills are worked out off the
// window's thread (fill-runner.ts): a request names the spot and what it
// covered, and its answer is laid on the spot, as a step of its own, only if
// the spot still covers the same on the same photo's image; otherwise (an
// undo, a move, another photo) it is let go.
//
// A fill is right only for the photo, image and spot it was worked out for,
// which it is stamped with. After each commit, and once a photo's image is in,
// a fill stamped otherwise (pasted, synced, applied with a preset, or for the
// spot elsewhere) is worked out again here; until then the stage draws the
// spot's plain heal. Each such fill is worked out again once, so an undo back
// to it leaves it, and the redo, as they were.

import { React, api } from "./rt";
import type { RetouchSpot } from "./safelight";
import { decodeFill, encodeFill, fillBlock, imageLook, sameLook } from "./fill-data";
import type { FillStamp, StoredFill } from "./fill-data";
import { localRunner } from "./fill-runner";
import type { FillRunner } from "./fill-runner";
import type { HealFill } from "./heal-fill";
import { spotRegion } from "./heal-region";
import { FILL_KEY } from "./stages";
import { updateSpot } from "./state";

// FNV-1a over a string's UTF-16 units, as hex.
function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}

/** What spot `s` covers, as a fill's stamp names it. */
export const coverKey = (s: RetouchSpot): string => hashText(JSON.stringify(spotRegion(s)));

/** Spot `s`'s fill, placed where the spot is; null when it heals or clones. */
export const fillOf = (s: RetouchSpot): HealFill | null => decodeFill(s.bag?.[FILL_KEY], s);

const develop = () => api.stores.useDevelopStore.getState();

// The search image the runner holds: whose it is, its look, and a count of
// images handed over, so an answer worked out on an earlier one is let go.
const image = { photo: null as string | null, look: "", generation: 0 };

const stampFor = (s: RetouchSpot): FillStamp => ({ photo: image.photo ?? "", look: image.look, cover: coverKey(s) });

/** Give spot `s` its fill, worked out on the image held now, or take it away
 *  with null. */
export function setFill(s: RetouchSpot, fill: HealFill | null): void {
  const { [FILL_KEY]: _old, ...rest } = s.bag ?? {};
  const bag = fill ? { ...rest, [FILL_KEY]: encodeFill(fill, s, stampFor(s)) } : rest;
  updateSpot(s.id, { bag: Object.keys(bag).length > 0 ? bag : undefined });
}

let runner: FillRunner = localRunner();

// Requests waiting for the open photo's image, let go with LET_GO when the
// runner is.
const LET_GO = new Error("let go");
let imageWaiters: { go: () => void; drop: (e: Error) => void }[] = [];

/** Where fills are worked out from now on, starting with no image; the last
 *  runner, and what was asked of it, is let go. */
export function setFillRunner(next: FillRunner): void {
  runner.dispose();
  runner = next;
  Object.assign(image, { photo: null, look: "" });
  for (const w of imageWaiters) w.drop(LET_GO);
  imageWaiters = [];
  ranked.clear();
  redone.clear();
}

const imageIsOpen = () => image.photo !== null && image.photo === develop().photoId;

const openImage = (): Promise<void> =>
  imageIsOpen() ? Promise.resolve() : new Promise((go, drop) => imageWaiters.push({ go, drop }));

/** Hand the runner the open photo's search image (alongside
 *  setHealSourceImage), then fill again what was filled for another. */
export function setFillImage(data: Uint8ClampedArray, width: number, height: number): void {
  image.photo = develop().photoId;
  image.look = imageLook(data, width, height);
  image.generation++;
  ranked.clear();
  runner.setImage(data, width, height);
  if (imageIsOpen()) {
    const waiting = imageWaiters;
    imageWaiters = [];
    for (const w of waiting) w.go();
  }
  refillStale();
}

// A spot's fills, cheapest first, kept while it covers the same pixels of the
// same image, so New source steps through them without searching again.
const ranked = new Map<string, Promise<HealFill[]>>();

const coverOf = (s: RetouchSpot) =>
  `${develop().photoId}|${image.generation}|${s.id}|${JSON.stringify(spotRegion(s))}`;

function fillsFor(s: RetouchSpot): Promise<HealFill[]> {
  const key = coverOf(s);
  let held = ranked.get(key);
  if (!held) {
    held = runner.fills(spotRegion(s));
    ranked.set(key, held);
    held.catch(() => ranked.delete(key));
  }
  return held;
}

// The spots whose fill is being worked out, for the panel's wait indicator.
const pending = new Set<string>();
const listeners = new Set<() => void>();
let anyPending = false;
const pendingChanged = () => {
  anyPending = pending.size > 0;
  for (const l of listeners) l();
};

const subscribePending = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** React hook: whether any spot's fill is being worked out. */
export const useFillPending = (): boolean => React.useSyncExternalStore(subscribePending, () => anyPending);

// A stored fill's copies, hashed once each.
const storedHashes = new WeakMap<object, string>();
function storedHash(stored: object): string {
  let h = storedHashes.get(stored);
  if (h === undefined) {
    const { offsets, seed } = stored as Partial<StoredFill>;
    h = `${hashText(String(offsets))}:${String(seed)}`;
    storedHashes.set(stored, h);
  }
  return h;
}

// The fills already worked out again, each as it lay on its spot and photo.
const redone = new Set<string>();
function redoneKey(s: RetouchSpot): string | null {
  const stored = s.bag?.[FILL_KEY];
  if (typeof stored !== "object" || stored === null) return null;
  return `${develop().photoId}|${s.id}|${coverKey(s)}|${storedHash(stored)}`;
}

/** Whether spot `s`'s fill was worked out for another photo, image or spot. */
function isStale(s: RetouchSpot): boolean {
  const stamp = fillBlock(s.bag?.[FILL_KEY])?.stamp;
  if (stamp === undefined) return false;
  return !stamp || stamp.photo !== image.photo || !sameLook(stamp.look, image.look) || stamp.cover !== coverKey(s);
}

/** Fill again, each once, the open photo's spots whose fills were worked out
 *  for another photo, image or spot. Run after each commit. */
export function refillStale(): void {
  if (!imageIsOpen()) return;
  for (const s of develop().params.retouch) {
    const key = redoneKey(s);
    if (key !== null && !redone.has(key) && isStale(s)) void fillSpot(s, "Fill Spot");
  }
}

// Requests under way, so two asking for the same fill of the same spot (a
// move's release and the commit check after it) share one step.
const underWay = new Map<string, Promise<boolean>>();

/** Fill spot `s` from its surroundings, as step `label`, once its fills are
 *  in: the cheapest, or with `after` the one after that fill in cost order
 *  (round to the cheapest), with `also` changed on the spot in the same step.
 *  Resolves true when the fill was laid on the spot;
 *  false, with a notice when nothing fits, when it wasn't. */
export function fillSpot(s: RetouchSpot, label: string, after?: HealFill, also: Partial<RetouchSpot> = {}): Promise<boolean> {
  const key = `${coverOf(s)}|${label}|${after?.seed ?? ""}|${JSON.stringify(also)}`;
  const running = underWay.get(key);
  if (running) return running;
  const was = redoneKey(s);
  if (was !== null) redone.add(was);
  const request = fillWhenIn(s, label, after, also).finally(() => underWay.delete(key));
  underWay.set(key, request);
  return request;
}

async function fillWhenIn(s: RetouchSpot, label: string, after: HealFill | undefined, also: Partial<RetouchSpot>): Promise<boolean> {
  const region = JSON.stringify(spotRegion(s));
  const current = () => develop().params.retouch.find((o) => o.id === s.id);
  pending.add(s.id);
  pendingChanged();
  let key: string;
  let fills: HealFill[];
  try {
    await openImage();
    const now = current();
    if (!now || JSON.stringify(spotRegion(now)) !== region) return false;
    key = coverOf(now);
    fills = await fillsFor(now);
  } catch (e) {
    if (e === LET_GO) return false;
    api.ui.notify({
      message: api.i18n.t("Heal couldn't fill this spot: {error}", { error: e instanceof Error ? e.message : String(e) }),
      tone: "warning",
    });
    return false;
  } finally {
    pending.delete(s.id);
    pendingChanged();
  }
  const now = current();
  if (!now || coverOf(now) !== key) return false;
  if (fills.length === 0) {
    api.ui.notify({ message: api.i18n.t("Nothing in reach to fill this spot from."), tone: "info" });
    return false;
  }
  const at = after ? fills.findIndex((f) => f.seed === after.seed) : -1;
  setFill(now, fills[(at + 1) % fills.length]);
  if (Object.keys(also).length > 0) updateSpot(now.id, also);
  await develop().commitEdit(label);
  return true;
}

/** After spot `id` took a new size or feather, fill it again for what it now
 *  covers; opacity leaves what it covers as it was. */
export function refillIfSized(id: string, setting: "size" | "feather" | "opacity"): void {
  const s = develop().params.retouch.find((o) => o.id === id);
  if (s && setting !== "opacity" && fillOf(s)) void fillSpot(s, "Fill Spot");
}
