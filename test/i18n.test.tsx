// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Heal in the interface's language (Safelight 3.2.11, #326). Its text is keyed
// by the English: the panel and the notices read it through api.i18n, and what
// it registers (the panel's title, the New heal source shortcut) Safelight
// translates under the same keys. Every locale file translates every key the
// extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { HealPanel } from "../src/HealPanel";
import { HEAL_TOOL, HealCanvas } from "../src/HealCanvas";
import { React } from "../src/rt";
import type { RetouchSpot } from "../src/safelight";
import { NEW_SOURCE_ACTION, newSource } from "../src/new-source";
import { setHealSourceImage } from "../src/heal-source";
import { encodeFill } from "../src/fill-data";
import { coverKey, fillSpot, setFillRunner } from "../src/fills";
import { localRunner, type FillRunner } from "../src/fill-runner";
import type { HealFill } from "../src/heal-fill";
import { FILL_KEY, MAX_RBRUSH } from "../src/stages";
import { setHealTool } from "../src/state";
import manifest from "../safelight.json";
import { fakeApi, type Rig } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

// jsdom has no pointer capture; the canvas captures the pointer it paints with.
HTMLElement.prototype.setPointerCapture ??= () => {};

const RECT = { x: 0, y: 0, w: 1000, h: 1000 };
const GREY = { data: new Uint8ClampedArray(64 * 64 * 4).fill(128), width: 64, height: 64 };

const spot = (over: Partial<RetouchSpot> = {}): RetouchSpot => ({
  id: "s1",
  shape: "circle",
  mode: "heal",
  visible: true,
  dstX: 0.5,
  dstY: 0.5,
  srcX: 0.3,
  srcY: 0.4,
  radius: 0.05,
  feather: 50,
  opacity: 80,
  angle: 0,
  scale: 1,
  recolorR: 0.1,
  recolorG: 0.2,
  recolorB: 0.3,
  ...over,
});

const aFill = (): HealFill => ({
  levelW: 512,
  levelH: 512,
  mapX: 230,
  mapY: 230,
  mapW: 6,
  mapH: 5,
  offsets: Int16Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? -40 : 3)),
  shadeCols: 2,
  shadeRows: 2,
  shades: new Float32Array(12),
  seed: 1,
  cost: 0,
});

const filled = (over: Partial<RetouchSpot>): RetouchSpot => {
  const s = spot(over);
  return { ...s, bag: { [FILL_KEY]: encodeFill(aFill(), s, { photo: "p", look: "", cover: coverKey(s) }) } };
};

/** A fill runner whose search answers `fills`. */
const answering = (fills: () => Promise<HealFill[]>): FillRunner => ({ setImage: () => {}, fills, dispose: () => {} });

let started = false;

function start(opts?: Parameters<typeof fakeApi>[0]): Rig {
  const rig = fakeApi(opts);
  activate(rig.api);
  started = true;
  return rig;
}

const setSpots = (rig: Rig, retouch: RetouchSpot[]) =>
  rig.develop.setState({ params: { ...rig.develop.getState().params, retouch } });

afterEach(() => {
  if (started) deactivate();
  started = false;
  cleanup();
  setHealSourceImage(new Uint8ClampedArray(0), 0, 0);
});

/** Paint past the brush strokes the stage draws, which Heal refuses with a notice. */
function paintPastTheLimit(rig: Rig) {
  const dabs = [
    { x: 0.9, y: 0.9, radius: 0.02, erase: false, feather: 0.5 },
    { x: 0.91, y: 0.9, radius: 0.02, erase: false, feather: 0.5 },
  ];
  setSpots(rig, Array.from({ length: MAX_RBRUSH }, (_, i) => spot({ id: `b${i}`, shape: "brush", dabs, dstX: 0.9, dstY: 0.9, srcX: 0.9, srcY: 0.9 })));
  render(<HealCanvas rect={RECT} />);
  const canvas = document.querySelector("[data-heal-canvas]") as HTMLElement;
  fireEvent.pointerDown(canvas, { pointerId: 1, button: 0, clientX: 300, clientY: 500 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 400, clientY: 500 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 500, clientY: 500 });
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 500, clientY: 500 });
  cleanup();
}

/** Every key Heal shows: what it registers, what the panel asks for in every
 *  state it has, and its notices. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>();
  const rig = start();
  for (const p of rig.panels) keys.add(p.title);
  for (const k of rig.keybindings) keys.add(k.label);
  keys.add(manifest.name);

  render(<HealPanel />);
  cleanup();
  setSpots(rig, [spot(), spot({ id: "s2", mode: "clone" }), filled({ id: "s3" })]);
  act(() => {
    setHealTool({ selectedSpotId: "s1" });
    rig.api.develop.setCanvasTool(HEAL_TOOL);
  });
  render(<HealPanel />);
  cleanup();
  rig.rebind(NEW_SOURCE_ACTION, "");
  render(<HealPanel />);
  // A fill waiting for the photo's image.
  act(() => void fillSpot(spot(), "Fill Spot"));
  cleanup();
  setFillRunner(localRunner());

  paintPastTheLimit(rig);

  rig.showSource(GREY);
  setSpots(rig, [spot({ radius: 0.2 })]);
  setHealTool({ selectedSpotId: "s1" });
  newSource();

  setSpots(rig, [spot()]);
  setFillRunner(answering(() => Promise.reject(new Error("worker lost"))));
  rig.showSource(GREY);
  await fillSpot(spot(), "Fill Spot");
  setFillRunner(answering(() => Promise.resolve([])));
  rig.showSource(GREY);
  await fillSpot(spot(), "Fill Spot");
  setFillRunner(localRunner());

  expect(rig.notices).toHaveLength(4);
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Heal in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    expect(keys).toContain("Filling");
    expect(keys).toContain("Try another source for this spot");
    expect(keys).toContain("Try another source for this spot ({key})");
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels the panel and its spots in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = start({ language: "fr", messages: fr });
    setSpots(rig, [spot(), spot({ id: "s2", mode: "clone" })]);
    const { container } = render(<HealPanel />);
    expect(screen.getByRole("button", { name: fr.Fill })).toBeTruthy();
    expect(rig.sliders(container).map((s) => s.label)).toEqual([fr.Size, fr.Feather, fr.Opacity]);
    expect(screen.getByRole("list").getAttribute("aria-label")).toBe(fr.Spots);
    const second = fr["Clone {n}"].replace("{n}", "2");
    expect(screen.getByRole("button", { name: second })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: fr["Delete {name}"].replace("{name}", second) }));
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Delete Spot" }]);
  });

  it("says a spot has no other source in the language in use", () => {
    const zh = locale("zh-Hans");
    const rig = start({ language: "zh-Hans", messages: zh });
    rig.showSource(GREY);
    setSpots(rig, [spot({ radius: 0.2 })]);
    setHealTool({ selectedSpotId: "s1" });
    newSource();
    expect(rig.notices).toEqual([{ message: zh["No other source fits this spot."], tone: "info" }]);
  });
});
