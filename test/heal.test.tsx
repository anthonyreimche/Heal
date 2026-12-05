// What activate() registers, the stage that draws the spots (its text pinned
// by the hashes core holds for each line, its values from the spots), the
// panel and the canvas tool: painting a spot, moving it, sizing the brush.

import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LINE, PANEL_ID, STYLESHEET_ID, activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import type { DevelopParams, ProcessingStageContribution, RetouchSpot, StageDeriveContext } from "../src/safelight";
import { HealPanel } from "../src/HealPanel";
import { HEAL_TOOL, HealCanvas } from "../src/HealCanvas";
import { type Line, MAX_RBRUSH, MAX_SPOTS, STAGE_ID, healStage } from "../src/stages";
import { healTool, setHealTool } from "../src/state";
import { NEW_SOURCE_ACTION } from "../src/new-source";
import { setHealSourceImage } from "../src/heal-source";
import { FILL_TEX_WIDTH, decodeFill, encodeFill, fillBlock, imageLook, ownerTexture } from "../src/fill-data";
import type { FillStamp } from "../src/fill-data";
import { coverKey } from "../src/fills";
import { rankedFills } from "../src/heal-fill";
import type { HealFill } from "../src/heal-fill";
import { spotRegion } from "../src/heal-region";
import { FILL_KEY } from "../src/stages";
import { fakeApi, PARAMS, type Rig } from "./support/fake-api";

// jsdom has no pointer capture.
HTMLElement.prototype.setPointerCapture ??= () => {};

/** core's ESSENTIAL_LINE_HASHES for safelight.heal.retouch. Line 3 took the
 *  footprint membrane and the stroke recolour in 3.1.1, and the fills in
 *  3.1.2; core's copy follows it. */
const LINE_HASHES: Record<Line, string> = {
  1: "747ee2bf13ec1faaefaf6369283678f1bbcd97ef8de2bfe69c43b1ce6d671767",
  2: "7d48e923e283d2a22f084c7fe42009bf25c480a880d8cc977bac37849782b8a7",
  3: "0bc30aada1559a77b4e323aab213a28b6f97bc11ace5245bd8b83d05e0f54fb6",
};

/** What a line's hash covers, as the app's stageText writes it. */
const stageText = (s: ProcessingStageContribution): string =>
  JSON.stringify([
    s.id, s.phase, s.priority ?? null, s.anchor ?? null, s.glsl, s.helpers ?? null, s.uniforms, s.textures ?? null,
    ...(s.defines ? [s.defines, s.patch ?? null] : []),
  ]);

/** The heal stage reads no settings. */
const DERIVE: StageDeriveContext = { settings: <T,>(_key: string, fallback: T) => fallback };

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

let rig: Rig;
const params = () => rig.develop.getState().params;
const setParams = (over: Partial<DevelopParams>) => rig.develop.setState({ params: { ...params(), ...over } });
const RECT = { x: 0, y: 0, w: 1000, h: 1000 };

beforeEach(() => {
  rig = fakeApi();
  activate(rig.api);
});

afterEach(() => {
  deactivate();
  cleanup();
  setHealSourceImage(new Uint8ClampedArray(0), 0, 0);
});

describe("activate", () => {
  it("registers the Heal panel, as core's core.retouch did, and this line's stage", () => {
    expect(PANEL_ID).toBe("core.retouch");
    expect(rig.panels).toEqual([
      {
        id: "core.retouch",
        title: "Heal",
        component: HealPanel,
        defaultDock: { module: "develop", direction: "left", order: 1, width: 240, height: 160 },
        modules: ["develop"],
        onReset: expect.any(Function),
      },
    ]);
    expect(rig.stylesheets.map((s) => s.id)).toEqual([STYLESHEET_ID]);
    expect(rig.stages.map((s) => s.id)).toEqual([STAGE_ID]);
    expect(stageText(rig.stages[0])).toBe(stageText(healStage(LINE)));
  });

  it("removes every spot as one step on reset, dropping the selection", () => {
    setHealTool({ selectedSpotId: "s1" });
    rig.panels[0].onReset?.();
    expect(rig.calls).toEqual([{ resetParams: ["retouch"], label: "Reset Heal" }]);
    expect(healTool().selectedSpotId).toBeNull();
  });

  it("hands each photo its owner key for the fills it owns, as a per-photo texture", async () => {
    const provide = rig.providers.get(`${STAGE_ID}.uFillOwner`);
    expect(provide).toBeDefined();
    const signal = new AbortController().signal;
    expect(await provide!("photo-1", signal, {})).toEqual(ownerTexture("photo-1"));
  });

  it("lets go of the tool and the selection when another photo opens", () => {
    rig.api.develop.setCanvasTool(HEAL_TOOL);
    setHealTool({ selectedSpotId: "s1" });
    act(() => rig.develop.setState({ photoId: "q" }));
    expect(rig.held()).toBeNull();
    expect(healTool().selectedSpotId).toBeNull();
  });
});

describe("the stage", () => {
  it.each([1, 2, 3] as const)("holds line %i as core's copy does", (line) => {
    expect(createHash("sha256").update(stageText(healStage(line))).digest("hex")).toBe(LINE_HASHES[line]);
  });

  it("declares the spots at the retouch anchor and patches while any are shown", () => {
    const stage = healStage(3);
    expect(stage).toMatchObject({ id: STAGE_ID, phase: "geometry", anchor: "retouch", glsl: "" });
    expect(stage.defines).toEqual({ MAX_SPOTS: 32, MAX_RBRUSH: 4 });
    expect(stage.textures).toEqual([
      { key: "uRetouchTex", kind: "atlas" },
      { key: "uFillTex", kind: "photo" },
      { key: "uFillOwner", kind: "dynamic", perPhoto: true, format: "rgba16f" },
    ]);
    expect(stage.patch).toEqual({ active: ["uSpotCount", "uRetouchCount"] });
  });

  it("writes each shown circle's placement, its source turn and its recolour, none for a clone", () => {
    const values = healStage(3).derive!({
      ...PARAMS,
      retouch: [
        spot(),
        spot({ id: "hidden", visible: false }),
        spot({ id: "c", mode: "clone", angle: Math.PI / 2, scale: 2 }),
      ],
    }, DERIVE);
    expect(values.uSpotCount).toBe(2);
    const a = values.uSpotA as number[];
    expect(a).toHaveLength(MAX_SPOTS * 4);
    expect(a.slice(0, 4)).toEqual([0.5, 0.5, 0.3, 0.4]);
    expect((values.uSpotB as number[]).slice(0, 8)).toEqual([0.05, 0.5, 0.8, 1, 0.05, 0.5, 0.8, 0]);
    const c = (values.uSpotC as number[]).slice(4, 8);
    expect(c[0]).toBeCloseTo(0);
    expect(c.slice(1)).toEqual([1, 0.5, 0]);
    expect((values.uSpotTint as number[]).slice(0, 8)).toEqual([0.1, 0.2, 0.3, 0, 0, 0, 0, 0]);
  });

  it("hands the brush strokes to the atlas in channel order, with their source offsets", () => {
    const dabs = [{ x: 0.5, y: 0.5, radius: 0.02, erase: false, feather: 0.5 }];
    const values = healStage(3).derive!({
      ...PARAMS,
      retouch: [
        spot({ id: "b1", shape: "brush", dabs }),
        spot({ id: "empty", shape: "brush", dabs: [] }),
        spot({ id: "b2", shape: "brush", dabs, opacity: 50, srcX: 0.6, srcY: 0.5 }),
      ],
    }, DERIVE);
    expect(values.uSpotCount).toBe(0);
    expect(values.uRetouchCount).toBe(2);
    expect(values.uRetouchTex).toEqual([{ id: "b1", dabs }, { id: "b2", dabs }]);
    expect(values.uRetouchCh).toEqual([0, 1, 2, 3]);
    const data = values.uRetouchData as number[];
    expect(data.slice(0, 3)).toEqual([0.3 - 0.5, 0.4 - 0.5, 0.8]);
    expect(data.slice(4, 7)).toEqual([0.6 - 0.5, 0, 0.5]);
  });

  it("recolours each heal stroke on line 3, as a circle heal is, and leaves a clone stroke as it is", () => {
    const dabs = [{ x: 0.5, y: 0.5, radius: 0.02, erase: false, feather: 0.5 }];
    const retouch = [
      spot({ id: "b1", shape: "brush", dabs }),
      spot({ id: "b2", shape: "brush", dabs, mode: "clone" }),
    ];
    const values = healStage(3).derive!({ ...PARAMS, retouch }, DERIVE);
    expect(values.uRetouchTint).toEqual([0.1, 0.2, 0.3, 0, 0, 0, 0, 0, ...new Array((MAX_RBRUSH - 2) * 4).fill(0)]);
    expect(healStage(3).uniforms.map((u) => u.key)).toContain("uRetouchTint");
    expect(healStage(3).helpers).toContain("healShift(tapped, uRetouchTint[i].rgb)");
    // The frozen lines draw a stroke as a copy, as they always did.
    for (const line of [1, 2] as const) {
      expect(healStage(line).derive!({ ...PARAMS, retouch }, DERIVE)).not.toHaveProperty("uRetouchTint");
      expect(healStage(line).uniforms.map((u) => u.key)).not.toContain("uRetouchTint");
    }
  });
});

describe("the stage's fills", () => {
  const dabs = [{ x: 0.5, y: 0.5, radius: 0.02, erase: false, feather: 0.5 }];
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
  const filled = (over: Partial<RetouchSpot> = {}) => {
    const s = spot(over);
    return { ...s, bag: { [FILL_KEY]: encodeFill(aFill(), s, { photo: "p", look: "", cover: coverKey(s) }) } };
  };

  it("draws line 3's fills from a texture derive makes of the spots' own fills, with no uniform rows for them", () => {
    const stage = healStage(3);
    expect(stage.textures).toEqual([
      { key: "uRetouchTex", kind: "atlas" },
      { key: "uFillTex", kind: "photo" },
      { key: "uFillOwner", kind: "dynamic", perPhoto: true, format: "rgba16f" },
    ]);
    const keys = stage.uniforms.map((u) => u.key);
    expect(keys).toContain("uRetouchFill");
    expect(keys).toContain("uFillVersion");
    // Five rows: a stroke's start and anchor each, and the version.
    const rows = (k: string) => stage.uniforms.filter((u) => u.key === k).reduce((n, u) => n + (u.length ?? 1), 0);
    expect(rows("uRetouchFill") + rows("uFillVersion")).toBe(MAX_RBRUSH + 1);
    for (const line of [1, 2] as const) {
      expect(healStage(line).textures).toEqual([{ key: "uRetouchTex", kind: "atlas" }]);
      expect(healStage(line).uniforms.map((u) => u.key)).not.toContain("uRetouchFill");
    }
  });

  it("starts each filled spot's block where its row says, and none for a spot without a fill", () => {
    const retouch = [spot(), filled({ id: "f1" }), filled({ id: "b1", shape: "brush", dabs })];
    const values = healStage(3).derive!({ ...PARAMS, retouch }, DERIVE);
    const c = values.uSpotC as number[];
    expect(c[3]).toBe(0);
    expect(c[7]).toBe(1);
    const tex = values.uFillTex as { width: number; data: Float32Array };
    expect(tex.width).toBe(FILL_TEX_WIDTH);
    const rf = values.uRetouchFill as number[];
    expect(rf[0]).toBeGreaterThan(1);
    expect(rf.slice(1, 3)).toEqual([0.5, 0.5]);
    expect(Array.from(tex.data.slice((rf[0] - 1) * 4, (rf[0] - 1) * 4 + 4))).toEqual([6, 5, 512, 512]);
    expect(values.uFillVersion).toBeGreaterThan(0);
    // The frozen lines draw no fills.
    for (const line of [1, 2] as const) {
      const frozen = healStage(line).derive!({ ...PARAMS, retouch }, DERIVE);
      expect((frozen.uSpotC as number[])[7]).toBe(0);
      expect(frozen).not.toHaveProperty("uFillTex");
    }
  });

  it("keeps the same texture while a filled spot is dragged, so nothing is sent again but the anchor", () => {
    const f = filled({ id: "f1" });
    const a = healStage(3).derive!({ ...PARAMS, retouch: [f] }, DERIVE);
    const b = healStage(3).derive!({ ...PARAMS, retouch: [{ ...f, dstX: 0.6, srcX: 0.4 }] }, DERIVE);
    expect(b.uFillTex).toBe(a.uFillTex);
    expect(b.uFillVersion).toBe(a.uFillVersion);
  });

  it("draws a filled spot on line 3, and every other spot as before", () => {
    const helpers = healStage(3).helpers ?? "";
    expect(helpers).toContain("highp int fill = int(tc.w) - 1;");
    expect(helpers).toContain("highp int fill = int(rf.x) - 1;");
    expect(helpers).toContain(`const highp int kFillTexWidth = ${FILL_TEX_WIDTH};`);
    // A fill the open photo doesn't own draws as the spot's plain heal.
    expect(helpers.match(/vec4 filled = fillDraw\(fill, [^;]+\);\s+if \(filled\.a > 0\.5\) \{/g)).toHaveLength(2);
    for (const line of [1, 2] as const) expect(healStage(line).helpers).not.toContain("fillDraw");
  });

  it("reads at most sixteen texels a pixel for a fill, against a heal spot's 161", () => {
    // The photo's owner key, three of the block's head, four offsets, four
    // shade cells and at most four copies. A circle heal reads 2 × 16 × 5
    // texels for its membrane plus its copy.
    const helpers = healStage(3).helpers ?? "";
    const body = (name: string) => {
      const start = helpers.indexOf(`${name}(`);
      const open = helpers.indexOf("{", start);
      let depth = 0;
      for (let i = open; i < helpers.length; i++) {
        if (helpers[i] === "{") depth++;
        if (helpers[i] === "}" && --depth === 0) return helpers.slice(open, i + 1);
      }
      throw new Error(`no ${name}`);
    };
    const count = (text: string, call: string) => (text.match(new RegExp(`\\b${call}\\(`, "g")) ?? []).length;
    expect(count(body("vec4 fillTexel"), "texelFetch")).toBe(1);
    expect(count(body("vec2 fillOffset"), "fillTexel")).toBe(1);
    expect(count(body("vec3 fillTap"), "textureLod")).toBe(1);
    expect(count(body("vec2 fillOwner"), "texelFetch")).toBe(1);
    const draw = body("vec4 fillDraw");
    expect(count(draw, "textureLod") + count(draw, "texture") + count(draw, "texelFetch")).toBe(0);
    const reads = count(draw, "fillTexel") + count(draw, "fillOffset") + count(draw, "fillTap") + count(draw, "fillOwner");
    expect(reads).toBeLessThanOrEqual(16);
  });
});

describe("the panel", () => {
  const button = (name: string) => screen.getByRole("button", { name });
  const modes = () => {
    const group = document.querySelector<HTMLElement>("[data-segmented]");
    if (!group) throw new Error("no segmented control");
    return group;
  };
  const mode = (name: string) => within(modes()).getByRole("button", { name });
  const heal = () => screen.getAllByRole("button", { name: "Heal" }).find((b) => !modes().contains(b))!;

  it("is the kit's button, filled while held, with how to heal in its tooltip, not in panel text", () => {
    render(<HealPanel />);
    expect(heal().dataset.active).toBeUndefined();
    fireEvent.click(heal());
    expect(button("Done").dataset.active).toBe("true");
    expect(button("Done").title).toBe("Click or drag · drag the source ring to resample");
    expect(screen.queryByText(/resample/)).toBeNull();
  });

  it("picks heal, clone or fill from the kit's segmented control, holding the mode in use", () => {
    render(<HealPanel />);
    expect(within(modes()).getAllByRole("button").map((b) => [b.textContent, b.dataset.active])).toEqual([
      ["Heal", "true"],
      ["Clone", undefined],
      ["Fill", undefined],
    ]);
    fireEvent.click(mode("Clone"));
    expect(healTool().mode).toBe("clone");
    expect(mode("Clone").dataset.active).toBe("true");
  });

  it("lists the spots as the kit's rows, the selected one marked current", () => {
    setParams({ retouch: [spot(), spot({ id: "s2", mode: "clone" })] });
    const { container } = render(<HealPanel />);
    const list = screen.getByRole("list", { name: "Spots" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(container.querySelector(".safelight-heal-spot")).toBeNull();
    const second = button("Clone 2");
    expect(second.getAttribute("aria-current")).toBeNull();
    fireEvent.click(second);
    expect(healTool().selectedSpotId).toBe("s2");
    expect(rig.held()).toBe(HEAL_TOOL);
    expect(button("Clone 2").getAttribute("aria-current")).toBe("true");
    expect(button("Heal 1").getAttribute("aria-current")).toBeNull();
  });

  it("holds the canvas with the heal tool, and Done lets go and drops the selection", () => {
    render(<HealPanel />);
    fireEvent.click(heal());
    expect(rig.held()).toBe(HEAL_TOOL);
    setHealTool({ selectedSpotId: "s1" });
    fireEvent.click(button("Done"));
    expect(rig.held()).toBeNull();
    expect(healTool().selectedSpotId).toBeNull();
  });

  it("starts new spots from the official brush, sized as Masking's brush is", () => {
    deactivate();
    rig = fakeApi({ brushDefaults: { size: 0.12, feather: 0.3, opacity: 0.9, flow: 0.7 } });
    activate(rig.api);
    expect(healTool()).toMatchObject({ size: 0.12, feather: 30, opacity: 90 });
    const { container } = render(<HealPanel />);
    const [size, feather, opacity] = rig.sliders(container);
    expect(size).toMatchObject({ min: 1, max: 50, step: 1, defaultValue: 12, value: 12 });
    expect(feather).toMatchObject({ min: 0, max: 100, step: 1, defaultValue: 30, value: 30 });
    expect(opacity).toMatchObject({ min: 0, max: 100, step: 1, defaultValue: 90, value: 90 });
  });

  it("sets what new spots take, showing the brush while Size drags", () => {
    const { container } = render(<HealPanel />);
    expect(screen.getByText("New spot defaults")).toBeTruthy();
    const [size, feather, opacity] = rig.sliders(container);
    act(() => size.onChange(10));
    expect(healTool()).toMatchObject({ size: 0.1, preview: true });
    act(() => size.onCommit?.());
    act(() => feather.onChange(20));
    act(() => opacity.onChange(60));
    fireEvent.click(mode("Clone"));
    expect(healTool()).toMatchObject({ feather: 20, opacity: 60, mode: "clone" });
    expect(rig.calls).toEqual([]);
  });

  it("heads the spot settings with the kit's Section, the controls in a Stack", () => {
    const { container } = render(<HealPanel />);
    const section = screen.getByText("New spot defaults").closest("[data-section]");
    if (!section) throw new Error("the heading is not a kit Section");
    const stack = section.querySelector(":scope > [data-stack]");
    expect(stack?.getAttribute("data-gap")).toBe("2");
    expect(stack?.querySelector("[data-segmented]")).toBeTruthy();
    expect(stack?.querySelectorAll("[data-slider]")).toHaveLength(3);
    expect(container.querySelector(".safelight-heal-caption")).toBeNull();
  });

  it("edits the selected spot instead, committing each change", () => {
    setParams({ retouch: [spot()] });
    setHealTool({ selectedSpotId: "s1" });
    const { container } = render(<HealPanel />);
    expect(screen.getByText("Editing spot")).toBeTruthy();
    const [size] = rig.sliders(container);
    expect(size.value).toBe(5);
    act(() => size.onChange(8));
    act(() => size.onCommit?.());
    fireEvent.click(mode("Clone"));
    expect(params().retouch[0]).toMatchObject({ radius: 0.08, mode: "clone" });
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Spot Size" }, { commitEdit: "Spot Mode" }]);
  });

  it("snaps a typed Feather or Opacity to the slider's whole steps, as core's sliders do", () => {
    const { container } = render(<HealPanel />);
    const [, feather, opacity] = rig.sliders(container);
    act(() => feather.onChange(20.4));
    act(() => opacity.onChange(60.6));
    expect(healTool()).toMatchObject({ feather: 20, opacity: 61 });
    setParams({ retouch: [spot()] });
    act(() => setHealTool({ selectedSpotId: "s1" }));
    const [, spotFeather, spotOpacity] = rig.sliders(container);
    act(() => spotFeather.onChange(33.3));
    act(() => spotOpacity.onChange(70.5));
    expect(params().retouch[0]).toMatchObject({ feather: 33, opacity: 71 });
    expect(rig.sliders(container).slice(1).map((s) => s.value)).toEqual([33, 71]);
  });

  it("snaps a typed Size to the slider's whole steps, for new spots and the selected one", () => {
    const { container } = render(<HealPanel />);
    const [size] = rig.sliders(container);
    act(() => size.onChange(7.6));
    expect(healTool().size).toBe(0.08);
    setParams({ retouch: [spot()] });
    act(() => setHealTool({ selectedSpotId: "s1" }));
    const [spotSize] = rig.sliders(container);
    act(() => spotSize.onChange(12.4));
    expect(params().retouch[0].radius).toBe(0.12);
  });

  it("hides a spot from its row's eye, shows it again, and deletes one from its ×", () => {
    setParams({ retouch: [spot(), spot({ id: "s2", mode: "clone" })] });
    render(<HealPanel />);
    expect(screen.getByText("2/32 spots")).toBeTruthy();
    fireEvent.click(button("Hide Heal 1"));
    expect(params().retouch[0].visible).toBe(false);
    expect(button("Heal 1").closest("li")?.hasAttribute("data-dimmed")).toBe(false);
    fireEvent.click(button("Show Heal 1"));
    expect(params().retouch[0].visible).toBe(true);
    fireEvent.click(button("Clone 2"));
    expect(healTool().selectedSpotId).toBe("s2");
    fireEvent.click(button("Delete Clone 2"));
    expect(params().retouch.map((s) => s.id)).toEqual(["s1"]);
    expect(healTool().selectedSpotId).toBeNull();
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([
      { commitEdit: "Spot Visibility" },
      { commitEdit: "Spot Visibility" },
      { commitEdit: "Delete Spot" },
    ]);
  });

  it("shows no list while the photo has no spots", () => {
    render(<HealPanel />);
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("says in the count's tooltip how many of the spots may be brush strokes", () => {
    render(<HealPanel />);
    expect(screen.getByText("0/32 spots").getAttribute("title")).toBe(
      `At most ${MAX_SPOTS} spots, ${MAX_RBRUSH} of them brush strokes`,
    );
  });

  it("resizes and feathers a selected brush stroke's dabs, laying more where a smaller brush leaves gaps", () => {
    rig.showSource({ data: new Uint8ClampedArray(4 * 4 * 2), width: 4, height: 2 });
    const dabs = [
      { x: 0.4, y: 0.5, radius: 0.04, erase: false, feather: 0.5 },
      { x: 0.405, y: 0.5, radius: 0.04, erase: false, feather: 0.5 },
    ];
    setParams({ retouch: [spot({ shape: "brush", radius: 0.04, dabs })] });
    setHealTool({ selectedSpotId: "s1" });
    const { container } = render(<HealPanel />);
    const [size, feather] = rig.sliders(container);
    act(() => size.onChange(1));
    act(() => size.onCommit?.());
    let made = params().retouch[0];
    expect(made.radius).toBe(0.01);
    expect(made.dabs?.every((d) => d.radius === 0.01)).toBe(true);
    // 0.005 across on a photo twice as wide as tall is 0.01 of its height: more
    // than half the new radius, so dabs go in every quarter of it.
    const xs = made.dabs?.map((d) => d.x) ?? [];
    expect(xs).toHaveLength(5);
    xs.forEach((x, i) => expect(x).toBeCloseTo(0.4 + i * 0.00125, 9));
    expect(made.dabs?.every((d) => d.y === 0.5 && d.feather === 0.5 && !d.erase)).toBe(true);
    act(() => feather.onChange(20));
    act(() => feather.onCommit?.());
    made = params().retouch[0];
    expect(made.feather).toBe(20);
    expect(made.dabs?.every((d) => d.feather === 0.2)).toBe(true);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Spot Size" }, { commitEdit: "Spot Feather" }]);
  });
});

describe("the canvas tool", () => {
  const canvas = () => document.querySelector("[data-heal-canvas]") as HTMLElement;
  const draw = () => render(<HealCanvas rect={RECT} />);

  it("heals a round spot where it is clicked, sourced clear of it with no pixels to search, in one step", () => {
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    const [made] = params().retouch;
    expect(made).toMatchObject({ shape: "circle", mode: "heal", dstX: 0.5, dstY: 0.5, radius: 0.08, feather: 50, opacity: 100 });
    expect(made.dabs).toBeUndefined();
    expect(made.srcX).toBeCloseTo(0.5 - 0.176);
    expect(made.srcY).toBeCloseTo(0.5 - 0.176);
    expect(healTool().selectedSpotId).toBe(made.id);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Retouch" }]);
  });

  it("paints a brush stroke while dragged", () => {
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 400, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    const [made] = params().retouch;
    expect(made.shape).toBe("brush");
    expect(made.dabs?.map((d) => d.x)).toEqual([0.3, 0.4, 0.5]);
  });

  it("moves a spot by its outline, its source with it", () => {
    setParams({ retouch: [spot()] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 550, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 550, clientY: 500 });
    expect(params().retouch).toHaveLength(1);
    expect(params().retouch[0].dstX).toBeCloseTo(0.55);
    expect(params().retouch[0].srcX).toBeCloseTo(0.35);
    expect(healTool().selectedSpotId).toBe("s1");
  });

  it("keeps the source of a spot moved by its outline inside the photo", () => {
    setParams({ retouch: [spot()] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 200, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 200, clientY: 500 });
    // The spot moves the whole way; its source stops with its feathered edge on the photo's.
    expect(params().retouch[0].dstX).toBeCloseTo(0.2);
    expect(params().retouch[0].srcX).toBeCloseTo(0.075);
  });

  it("keeps a spot moved by its outline on the photo, where it can be grabbed again", () => {
    setParams({ retouch: [spot()] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 2000 });
    expect(params().retouch[0].dstY).toBeCloseTo(1);
    expect(params().retouch[0].srcY).toBeCloseTo(0.9);
    // Past the edge the pointer moves nothing; it picks the spot up again where it left it.
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 1400 });
    expect(params().retouch[0].dstY).toBeCloseTo(1);
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 900 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 900 });
    expect(params().retouch[0].dstY).toBeCloseTo(0.9);
    expect(params().retouch[0].srcY).toBeCloseTo(0.8);
  });

  it("keeps a brush stroke moved by its outline on the photo, its source's every dab inside it", () => {
    const dabs = [0.1, 0.2, 0.3].map((x) => ({ x, y: 0.6, radius: 0.03, erase: false, feather: 0.5 }));
    setParams({ retouch: [spot({ shape: "brush", dabs, dstX: 0.1, dstY: 0.6, srcX: 0.1, srcY: 0.4, radius: 0.03 })] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 200, clientY: 600 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: -500, clientY: 600 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: -500, clientY: 600 });
    // The stroke's middle stops on the left edge...
    expect(params().retouch[0].dabs?.map((d) => d.x)).toEqual([
      expect.closeTo(-0.1),
      expect.closeTo(0),
      expect.closeTo(0.1),
    ]);
    // ...and its source's left dab a radius in from it.
    expect(params().retouch[0].srcX).toBeCloseTo(0.03);
  });

  it("keeps a dragged circle source, feather and all, inside the photo", () => {
    setParams({ retouch: [spot()] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 400 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 1200, clientY: -300 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 1200, clientY: -300 });
    // Radius 0.05 feathered 50% copies out to 0.075 from the centre.
    expect(params().retouch[0].srcX).toBeCloseTo(0.925);
    expect(params().retouch[0].srcY).toBeCloseTo(0.075);
  });

  it("keeps a dragged brush source's every dab inside the photo", () => {
    const dabs = [0.1, 0.2, 0.3].map((x) => ({ x, y: 0.6, radius: 0.03, erase: false, feather: 0.5 }));
    setParams({ retouch: [spot({ shape: "brush", dabs, dstX: 0.1, dstY: 0.6, srcX: 0.1, srcY: 0.4, radius: 0.03 })] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 200, clientY: 400 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: -500, clientY: 1500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: -500, clientY: 1500 });
    // The left end's dab sits a radius in from the left edge, the stroke a radius up from the bottom.
    expect(params().retouch[0].srcX).toBeCloseTo(0.03);
    expect(params().retouch[0].srcY).toBeCloseTo(0.97);
  });

  it("shows the move cursor over a spot or a source it would grab, the crosshair elsewhere", () => {
    const dabs = [0.1, 0.2, 0.3].map((x) => ({ x, y: 0.8, radius: 0.03, erase: false, feather: 0.5 }));
    setParams({
      retouch: [
        spot(),
        spot({ id: "s2", shape: "brush", dabs, dstX: 0.1, dstY: 0.8, srcX: 0.1, srcY: 0.9, radius: 0.03 }),
      ],
    });
    draw();
    const hover = (x: number, y: number) => fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: x, clientY: y });
    expect(canvas().style.cursor).toBe("crosshair");
    hover(300, 400);
    expect(canvas().style.cursor).toBe("move");
    hover(700, 200);
    expect(canvas().style.cursor).toBe("crosshair");
    // Anywhere on a stroke's source shape, where a press would move that source.
    hover(290, 905);
    expect(canvas().style.cursor).toBe("move");
    hover(500, 500);
    expect(canvas().style.cursor).toBe("move");
    fireEvent.pointerLeave(canvas());
    expect(canvas().style.cursor).toBe("crosshair");
  });

  it("caps a photo's spots", () => {
    setParams({ retouch: Array.from({ length: MAX_SPOTS }, (_, i) => spot({ id: `s${i}`, dstX: 0.9, dstY: 0.9, srcX: 0.9, srcY: 0.9 })) });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 100, clientY: 100 });
    expect(params().retouch).toHaveLength(MAX_SPOTS);
  });

  it("takes the official brush's shortcuts for its size, feather and opacity", () => {
    expect(HEAL_TOOL.wants?.("brush.larger")).toBe(true);
    expect(HEAL_TOOL.onAction?.("brush.larger")).toBe(true);
    expect(healTool().size).toBe(0.09);
    expect(rig.brushSteps.at(-1)).toEqual({ action: "brush.larger", brush: { size: 0.08, feather: 0.5, opacity: 1 } });
    expect(HEAL_TOOL.onAction?.("brush.featherUp")).toBe(true);
    expect(HEAL_TOOL.onAction?.("brush.opacityDown")).toBe(true);
    expect(healTool()).toMatchObject({ feather: 55, opacity: 90 });
  });

  it("steps the selected spot from the brush shortcuts, as its sliders do, a step each", () => {
    const dabs = [{ x: 0.5, y: 0.5, radius: 0.05, erase: false, feather: 0.5 }];
    setParams({ retouch: [spot(), spot({ id: "b1", shape: "brush", dabs })] });
    setHealTool({ selectedSpotId: "s1" });
    const before = { ...healTool() };
    expect(HEAL_TOOL.onAction?.("brush.larger")).toBe(true);
    expect(rig.brushSteps.at(-1)).toEqual({ action: "brush.larger", brush: { size: 0.05, feather: 0.5, opacity: 0.8 } });
    expect(HEAL_TOOL.onAction?.("brush.featherUp")).toBe(true);
    expect(HEAL_TOOL.onAction?.("brush.opacityDown")).toBe(true);
    expect(params().retouch[0]).toMatchObject({ radius: 0.06, feather: 55, opacity: 70 });
    expect(healTool()).toMatchObject({ size: before.size, feather: before.feather, opacity: before.opacity });
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([
      { commitEdit: "Spot Size" },
      { commitEdit: "Spot Feather" },
      { commitEdit: "Spot Opacity" },
    ]);
    // A stroke's dabs take the new size and feather, as from its sliders.
    setHealTool({ selectedSpotId: "b1" });
    HEAL_TOOL.onAction?.("brush.larger");
    HEAL_TOOL.onAction?.("brush.featherUp");
    const stroke = params().retouch[1];
    expect(stroke).toMatchObject({ radius: 0.06, feather: 55 });
    expect(stroke.dabs?.every((d) => d.radius === 0.06 && d.feather === 0.55)).toBe(true);
  });

  it("takes Delete whenever the tool is held, so core never removes the photo, and deletes only a selected spot", () => {
    setParams({ retouch: [spot(), spot({ id: "s2" })] });
    // With no spot selected (after deleting one, say) the key does nothing.
    expect(HEAL_TOOL.wants?.("mask.delete")).toBe(true);
    expect(HEAL_TOOL.onAction?.("mask.delete")).toBe(true);
    expect(params().retouch).toHaveLength(2);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([]);
    setHealTool({ selectedSpotId: "s2" });
    expect(HEAL_TOOL.wants?.("mask.delete")).toBe(true);
    expect(params().retouch).toHaveLength(2);
    expect(HEAL_TOOL.onAction?.("mask.delete")).toBe(true);
    expect(params().retouch.map((s) => s.id)).toEqual(["s1"]);
    expect(healTool().selectedSpotId).toBeNull();
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Delete Spot" }]);
  });

  it("leaves the flow shortcuts, which it has no setting for, and other actions to core", () => {
    expect(HEAL_TOOL.wants?.("brush.flowUp")).toBe(false);
    expect(HEAL_TOOL.onAction?.("brush.flowUp")).toBe(false);
    expect(HEAL_TOOL.wants?.("develop.zoomIn")).toBe(false);
    expect(HEAL_TOOL.onAction?.("develop.zoomIn")).toBe(false);
  });

  it("finishes a stroke whose pointer is cancelled, showing the ring again after", () => {
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerCancel(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    expect(params().retouch).toHaveLength(1);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([{ commitEdit: "Retouch" }]);
    fireEvent.pointerMove(canvas(), { pointerId: 2, clientX: 600, clientY: 500 });
    expect(rig.brushCursors().map((c) => c.at)).toEqual([{ x: 600, y: 500 }]);
  });

  it("draws and paints nothing until the canvas has laid out", () => {
    setParams({ retouch: [spot()] });
    rig.setView({ rect: null });
    draw();
    expect(canvas().querySelector("[data-spot]")).toBeNull();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 200, clientY: 100 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 200, clientY: 100 });
    expect(params().retouch.map((s) => s.id)).toEqual(["s1"]);
    expect(rig.calls).toEqual([]);
  });

  it("maps the pointer through the overlay core hands over", () => {
    rig.setView({ region: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 } });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    expect(params().retouch[0]).toMatchObject({ dstX: 0.75, dstY: 0.75 });
  });

  it("drops the selection on Escape", () => {
    setHealTool({ selectedSpotId: "s1" });
    HEAL_TOOL.onEscape?.();
    expect(healTool().selectedSpotId).toBeNull();
  });

  it("paints no brush stroke past the ones the stage draws, and says so", () => {
    const dabs = [
      { x: 0.9, y: 0.9, radius: 0.02, erase: false, feather: 0.5 },
      { x: 0.91, y: 0.9, radius: 0.02, erase: false, feather: 0.5 },
    ];
    const strokes = Array.from({ length: MAX_RBRUSH }, (_, i) => spot({ id: `b${i}`, shape: "brush", dabs, dstX: 0.9, dstY: 0.9, srcX: 0.9, srcY: 0.9 }));
    setParams({ retouch: strokes });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 400, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    expect(params().retouch.map((s) => s.id)).toEqual(strokes.map((s) => s.id));
    expect(rig.notices).toEqual([
      { message: `Heal draws up to ${MAX_RBRUSH} brush strokes on a photo. Delete one to paint another.`, tone: "info" },
    ]);
    expect(rig.calls.filter((c) => "commitEdit" in c)).toEqual([]);
    // A click still heals a round spot.
    fireEvent.pointerDown(canvas(), { pointerId: 2, button: 0, clientX: 300, clientY: 300 });
    fireEvent.pointerUp(canvas(), { pointerId: 2, clientX: 300, clientY: 300 });
    expect(params().retouch.at(-1)?.shape).toBe("circle");
  });

  it("keeps a clone's recolour, so switching it to Heal blends it", () => {
    // Darker on the right: a source picked there is recoloured up.
    const size = 64;
    const data = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) data.fill(i % size < 40 ? 150 : 100, i * 4, i * 4 + 3);
    rig.showSource({ data, width: size, height: size });
    setParams({ retouch: [spot({ mode: "clone", dstX: 0.3, srcX: 0.3, srcY: 0.2, recolorR: 0, recolorG: 0, recolorB: 0 })] });
    draw();
    // Drag the source ring across to the darker side.
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 200 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 800, clientY: 200 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 800, clientY: 200 });
    expect(params().retouch[0].recolorR).toBeGreaterThan(0.1);
  });

  it("recolours a dragged brush source from the stroke's own surroundings", () => {
    // Rows above 0.3 are 100 for the source to land on. Below, the stroke's
    // surroundings are 200, but 150 round the point the stroke started from.
    const size = 100;
    const data = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        data.fill(y < 30 ? 100 : x < 20 ? 150 : 200, i, i + 3);
        data[i + 3] = 255;
      }
    }
    rig.showSource({ data, width: size, height: size });
    const dabs = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5].map((x) => ({ x, y: 0.6, radius: 0.03, erase: false, feather: 0.5 }));
    setParams({ retouch: [spot({ shape: "brush", dabs, dstX: 0.1, dstY: 0.6, srcX: 0.1, srcY: 0.4, radius: 0.03, recolorR: 0, recolorG: 0, recolorB: 0 })] });
    draw();
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 400 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 300, clientY: 150 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 300, clientY: 150 });
    const made = params().retouch[0];
    expect(made.srcY).toBeCloseTo(0.15);
    expect(made.recolorR).toBeGreaterThan(80 / 255);
    expect(made.recolorR).toBeLessThan(100 / 255);
  });
});

describe("the source search", () => {
  it("searches the source pixels core hands over", () => {
    // A flat frame: the search finds a plain copy, so the spot's source moves
    // off the fallback offset to wherever the search put it, unturned.
    const size = 64;
    const data = new Uint8ClampedArray(size * size * 4).fill(128);
    rig.showSource({ data, width: size, height: size });
    render(<HealCanvas rect={RECT} />);
    const el = document.querySelector("[data-heal-canvas]") as HTMLElement;
    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(el, { pointerId: 1, clientX: 500, clientY: 500 });
    const [made] = params().retouch;
    expect(made).toMatchObject({ angle: 0, scale: 1, recolorR: 0, recolorG: 0, recolorB: 0 });
    expect(Math.hypot(made.srcX - 0.5, made.srcY - 0.5)).toBeGreaterThan(0.04);
  });
});

describe("a new source", () => {
  const canvas = () => document.querySelector("[data-heal-canvas]") as HTMLElement;
  // Even grain, which fits a source about as well anywhere.
  function grainSource(size = 128) {
    const data = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      let h = Math.imul(i, 374761393);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      data.fill(110 + (((h ^ (h >>> 16)) >>> 0) % 40), i * 4, i * 4 + 3);
      data[i * 4 + 3] = 255;
    }
    const image = { data, width: size, height: size };
    rig.showSource(image);
    return image;
  }
  const press = () => act(() => rig.keybindings.find((k) => k.id === NEW_SOURCE_ACTION)!.handler());
  const at = () => {
    const s = params().retouch[0];
    return { srcX: s.srcX, srcY: s.srcY };
  };
  const commits = () => rig.calls.filter((c) => "commitEdit" in c);
  function healAt(clientX: number, clientY: number) {
    render(<HealCanvas rect={RECT} />);
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX, clientY });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX, clientY });
  }

  it("is a Develop shortcut on /, which the person can rebind", () => {
    expect(rig.keybindings).toEqual([
      { id: NEW_SOURCE_ACTION, label: "New heal source", category: "Develop", defaultCombo: "/", handler: expect.any(Function) },
    ]);
  });

  it("moves the selected spot to the next source, a step each press, and comes back round to the first", () => {
    grainSource();
    healAt(500, 500);
    const first = at();
    const seen = [first];
    for (let i = 0; i < 12; i++) {
      press();
      const now = at();
      if (now.srcX === first.srcX && now.srcY === first.srcY) break;
      expect(seen).not.toContainEqual(now);
      seen.push(now);
    }
    expect(at()).toEqual(first);
    expect(seen.length).toBeGreaterThan(2);
    expect(commits()).toEqual([{ commitEdit: "Retouch" }, ...seen.map(() => ({ commitEdit: "New Source" }))]);
    // Each source is clear of the spot, unturned on grain, and recoloured.
    for (const s of seen) expect(Math.hypot(s.srcX - 0.5, s.srcY - 0.5)).toBeGreaterThan(0.08);
    expect(params().retouch[0]).toMatchObject({ dstX: 0.5, dstY: 0.5, radius: 0.08 });
  });

  it("steps on from wherever the source is, so an undone press is pressed again", () => {
    grainSource();
    healAt(500, 500);
    press();
    const once = params().retouch;
    press();
    const twice = at();
    act(() => setParams({ retouch: once }));
    press();
    expect(at()).toEqual(twice);
  });

  it("goes to the first pick from a source dragged by hand", () => {
    grainSource();
    healAt(500, 500);
    const first = at();
    act(() => setParams({ retouch: [{ ...params().retouch[0], srcX: 0.15, srcY: 0.2 }] }));
    press();
    expect(at()).toEqual(first);
  });

  it("moves a brush stroke's source, leaving the stroke where it is", () => {
    grainSource();
    render(<HealCanvas rect={RECT} />);
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 300, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 400, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 500 });
    const before = params().retouch[0];
    press();
    const after = params().retouch[0];
    expect(after.dabs).toEqual(before.dabs);
    expect({ x: after.srcX, y: after.srcY }).not.toEqual({ x: before.srcX, y: before.srcY });
    expect(after).toMatchObject({ angle: 0, scale: 1 });
  });

  it("leaves the photo alone with no spot selected, or outside Develop", () => {
    grainSource();
    healAt(500, 500);
    const first = at();
    setHealTool({ selectedSpotId: null });
    press();
    expect(at()).toEqual(first);
    setHealTool({ selectedSpotId: params().retouch[0].id });
    rig.ui.setState({ activeModule: "library" });
    press();
    expect(at()).toEqual(first);
    expect(commits()).toEqual([{ commitEdit: "Retouch" }]);
  });

  it("says so when no other source fits the spot", () => {
    // A spot too big for any source to clear it on this frame.
    rig.showSource({ data: new Uint8ClampedArray(64 * 64 * 4).fill(128), width: 64, height: 64 });
    setParams({ retouch: [spot({ radius: 0.2 })] });
    setHealTool({ selectedSpotId: "s1" });
    press();
    expect(at()).toEqual({ srcX: 0.3, srcY: 0.4 });
    expect(rig.notices).toEqual([{ message: "No other source fits this spot.", tone: "info" }]);
    expect(commits()).toEqual([]);
  });

  it("is a button on the selected spot, its shortcut in its tooltip", () => {
    grainSource();
    setParams({ retouch: [spot({ srcX: 0.15, srcY: 0.2 })] });
    render(<HealPanel />);
    expect(screen.queryByRole("button", { name: "New source" })).toBeNull();
    act(() => setHealTool({ selectedSpotId: "s1" }));
    const button = screen.getByRole("button", { name: "New source" });
    expect(button.title).toBe("Try another source for this spot (/)");
    fireEvent.click(button);
    expect(at()).not.toEqual({ srcX: 0.15, srcY: 0.2 });
    expect(commits()).toEqual([{ commitEdit: "New Source" }]);
    rig.rebind(NEW_SOURCE_ACTION, "Shift+N");
    act(() => setHealTool({ preview: false }));
    expect(screen.getByRole("button", { name: "New source" }).title).toBe("Try another source for this spot (Shift+N)");
    rig.rebind(NEW_SOURCE_ACTION, "");
    act(() => setHealTool({ preview: false }));
    expect(screen.getByRole("button", { name: "New source" }).title).toBe("Try another source for this spot");
  });
});

describe("filling from surroundings", () => {
  const canvas = () => document.querySelector("[data-heal-canvas]") as HTMLElement;
  const fillFor = (id: string) => {
    const s = params().retouch.find((o) => o.id === id);
    return s ? decodeFill(s.bag?.[FILL_KEY], s) : null;
  };
  const commits = () => rig.calls.filter((c) => "commitEdit" in c);
  const mode = (name: string) =>
    within(document.querySelector<HTMLElement>("[data-segmented]")!).getByRole("button", { name });
  // Grainy sky over grainy rock.
  function layered(size = 128) {
    const data = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      let h = Math.imul(i, 374761393);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const grain = ((h ^ (h >>> 16)) >>> 0) % 20;
      data.fill((Math.floor(i / size) < size / 2 ? 190 : 60) + grain, i * 4, i * 4 + 3);
      data[i * 4 + 3] = 255;
    }
    const image = { data, width: size, height: size };
    rig.showSource(image);
    return image;
  }
  function click(clientX: number, clientY: number) {
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX, clientY });
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX, clientY });
  }
  const filled = (id: string) => waitFor(() => expect(fillFor(id)).not.toBeNull());

  it("offers Fill beside Heal and Clone, explained in its tooltip", () => {
    render(<HealPanel />);
    expect(within(document.querySelector<HTMLElement>("[data-segmented]")!).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Heal",
      "Clone",
      "Fill",
    ]);
    expect(mode("Fill").title).toMatch(/several/);
    fireEvent.click(mode("Fill"));
    expect(healTool().mode).toBe("fill");
  });

  it("adds the spot at once, then files its cheapest fill on it as a step of its own", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    click(500, 500);
    const [made] = params().retouch;
    expect(made.mode).toBe("heal");
    // Released: the spot heals from one source until its fill is in.
    expect(fillFor(made.id)).toBeNull();
    expect(commits()).toEqual([{ commitEdit: "Retouch" }]);
    await filled(made.id);
    expect(rig.calls.some((c) => "setDynParam" in c)).toBe(false);
    expect(commits()).toEqual([{ commitEdit: "Retouch" }, { commitEdit: "Fill Spot" }]);
  });

  it("says Filling in the panel while a fill is worked out", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<><HealCanvas rect={RECT} /><HealPanel /></>);
    act(() => click(500, 500));
    expect(screen.getByText("Filling…")).toBeTruthy();
    await filled(params().retouch[0].id);
    expect(screen.queryByText("Filling…")).toBeNull();
  });

  it("lets a fill go whose spot was undone, or moved, before it came in", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    click(300, 500);
    const [first] = params().retouch;
    // Undone at once: the spot is gone when its fill comes in.
    act(() => setParams({ retouch: [] }));
    click(700, 500);
    const [second] = params().retouch;
    // Moved at once: it covers something else when its fill comes in.
    act(() => setParams({ retouch: [{ ...second, dstY: 0.3 }] }));
    await new Promise((r) => setTimeout(r, 50));
    expect(params().retouch.find((s) => s.id === first.id)).toBeUndefined();
    expect(fillFor(second.id)).toBeNull();
    expect(commits().filter((c) => c.commitEdit === "Fill Spot")).toHaveLength(0);
  });

  it("names a filled spot's row Fill and shows Fill as its mode", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<><HealCanvas rect={RECT} /><HealPanel /></>);
    click(500, 500);
    await filled(params().retouch[0].id);
    expect(screen.getByRole("button", { name: "Fill 1" })).toBeTruthy();
    expect(mode("Fill").dataset.active).toBe("true");
  });

  it("turns a selected spot into a fill once it is in, and back at once, a step each", async () => {
    layered();
    setParams({ retouch: [spot({ mode: "clone" })] });
    setHealTool({ selectedSpotId: "s1" });
    render(<HealPanel />);
    fireEvent.click(mode("Fill"));
    await filled("s1");
    expect(params().retouch[0].mode).toBe("heal");
    fireEvent.click(mode("Heal"));
    expect(fillFor("s1")).toBeNull();
    expect(params().retouch[0].bag?.[FILL_KEY]).toBeUndefined();
    expect(commits()).toEqual([{ commitEdit: "Spot Mode" }, { commitEdit: "Spot Mode" }]);
  });

  it("fills as many spots as the photo holds", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    // Each filled before the next, whose click would otherwise land on the
    // source ring an unfilled spot still shows.
    for (const x of [150, 300, 450, 600, 750, 900]) {
      click(x, 500);
      await filled(params().retouch.at(-1)!.id);
    }
    expect(params().retouch).toHaveLength(6);
  });

  it("draws no source to grab for a filled spot", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    click(500, 500);
    await filled(params().retouch[0].id);
    const g = document.querySelector("[data-spot]")!;
    expect(g.querySelectorAll("[stroke-dasharray]")).toHaveLength(0);
  });

  it("moves a filled spot's fill with it, and fills it again where it lands", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    click(500, 500);
    const [made] = params().retouch;
    await filled(made.id);
    const before = fillFor(made.id)!;
    fireEvent.pointerDown(canvas(), { pointerId: 1, button: 0, clientX: 500, clientY: 500 });
    fireEvent.pointerMove(canvas(), { pointerId: 1, clientX: 500, clientY: 300 });
    // While dragged, the fill is the same, carried with the spot.
    const carried = fillFor(made.id)!;
    expect(carried.mapY).toBeCloseTo(before.mapY - 0.2 * before.levelH, 6);
    expect(Array.from(carried.offsets)).toEqual(Array.from(before.offsets));
    fireEvent.pointerUp(canvas(), { pointerId: 1, clientX: 500, clientY: 300 });
    await waitFor(() => expect(commits().filter((c) => c.commitEdit === "Fill Spot")).toHaveLength(2));
    expect(commits()).toEqual([
      { commitEdit: "Retouch" },
      { commitEdit: "Fill Spot" },
      { commitEdit: "Retouch" },
      { commitEdit: "Fill Spot" },
    ]);
  });

  it("steps a filled spot through its fills in cost order on New source, round to the first", async () => {
    layered();
    setHealTool({ mode: "fill" });
    render(<HealCanvas rect={RECT} />);
    click(500, 500);
    const [made] = params().retouch;
    await filled(made.id);
    const ranked = rankedFills(spotRegion(params().retouch[0]));
    const seeds = [fillFor(made.id)!.seed];
    for (let i = 0; i < ranked.length; i++) {
      const was = commits().length;
      act(() => rig.keybindings.find((k) => k.id === NEW_SOURCE_ACTION)!.handler());
      await waitFor(() => expect(commits().length).toBe(was + 1));
      seeds.push(fillFor(made.id)!.seed);
    }
    expect(seeds).toEqual([...ranked.map((f) => f.seed), ranked[0].seed]);
    expect(commits().at(-1)).toEqual({ commitEdit: "New Source" });
  });

  describe("made for another photo, or for the spot elsewhere", () => {
    const stampOf = (id: string) => fillBlock(params().retouch.find((o) => o.id === id)?.bag?.[FILL_KEY])?.stamp ?? null;
    const fillSpots = () => commits().filter((c) => c.commitEdit === "Fill Spot");
    const settle = () => act(() => new Promise((r) => setTimeout(r, 50)));
    // A spot carrying a fill worked out under `stamp` (the spot's own cover
    // unless the stamp says otherwise).
    const carrying = (stamp: Partial<FillStamp>): RetouchSpot => {
      const s = spot({ feather: 0 });
      const fill: HealFill = {
        levelW: 128,
        levelH: 128,
        mapX: 57,
        mapY: 57,
        mapW: 14,
        mapH: 14,
        offsets: Int16Array.from({ length: 14 * 14 * 2 }, (_, i) => (i % 2 === 0 ? -20 : 0)),
        shadeCols: 4,
        shadeRows: 4,
        shades: new Float32Array(48),
        seed: 0,
        cost: 0,
      };
      return { ...s, bag: { [FILL_KEY]: encodeFill(fill, s, { photo: "p", look: "", cover: coverKey(s), ...stamp }) } };
    };
    const lookOf = (image: { data: Uint8ClampedArray; width: number; height: number }) =>
      imageLook(image.data, image.width, image.height);

    it("fills a pasted spot again for this photo, as a step of its own, stamped with the photo, its look and the spot", async () => {
      const image = layered();
      setParams({ retouch: [carrying({ photo: "other", look: lookOf(image) })] });
      await act(() => rig.develop.getState().commitEdit("Paste Settings"));
      await waitFor(() => expect(stampOf("s1")?.photo).toBe("p"));
      expect(stampOf("s1")).toEqual({ photo: "p", look: lookOf(image), cover: coverKey(params().retouch[0]) });
      expect(commits()).toEqual([{ commitEdit: "Paste Settings" }, { commitEdit: "Fill Spot" }]);
    });

    it("fills the spots of a photo opened with fills from elsewhere once its own image is in", async () => {
      const before = layered();
      act(() => rig.develop.setState({ photoId: "q", params: { ...params(), retouch: [carrying({ look: lookOf(before) })] } }));
      await settle();
      // The image held is still the last photo's.
      expect(fillSpots()).toHaveLength(0);
      const image = layered(96);
      await waitFor(() => expect(stampOf("s1")).toMatchObject({ photo: "q", look: lookOf(image) }));
      expect(fillSpots()).toHaveLength(1);
    });

    it("fills again a spot whose photo now decodes to another look", async () => {
      const image = layered();
      const elsewhere = lookOf({ data: new Uint8ClampedArray(64 * 64 * 4).fill(128), width: 64, height: 64 });
      setParams({ retouch: [carrying({ look: elsewhere })] });
      await act(() => rig.develop.getState().commitEdit("Paste Settings"));
      await waitFor(() => expect(stampOf("s1")?.look).toBe(lookOf(image)));
    });

    it("fills again a spot whose fill was worked out where it isn't", async () => {
      layered();
      setParams({ retouch: [carrying({ cover: "elsewhere" })] });
      await act(() => rig.develop.getState().commitEdit("Paste Settings"));
      await waitFor(() => expect(stampOf("s1")?.cover).toBe(coverKey(params().retouch[0])));
    });

    it("leaves alone a fill worked out here, for the spot as it is", async () => {
      const image = layered();
      setParams({ retouch: [carrying({ look: lookOf(image) })] });
      await act(() => rig.develop.getState().commitEdit("Paste Settings"));
      await settle();
      expect(fillSpots()).toHaveLength(0);
    });

    it("waits for a commit: a spot changed live asks for nothing", async () => {
      layered();
      act(() => setParams({ retouch: [carrying({ photo: "other" })] }));
      await settle();
      expect(commits()).toEqual([]);
      expect(stampOf("s1")?.photo).toBe("other");
    });

    it("lets a fill waiting for its photo's image go, without a word, when Heal stops", async () => {
      layered();
      act(() => rig.develop.setState({ photoId: "q", params: { ...params(), retouch: [spot()] } }));
      setHealTool({ selectedSpotId: "s1" });
      render(<HealPanel />);
      fireEvent.click(mode("Fill"));
      expect(screen.getByText("Filling…")).toBeTruthy();
      act(() => deactivate());
      await settle();
      expect(screen.queryByText("Filling…")).toBeNull();
      expect(rig.notices).toEqual([]);
      expect(commits()).toEqual([]);
    });

    it("fills a pasted spot once: undone back to the pasted fill, it is left for redo", async () => {
      layered();
      setParams({ retouch: [carrying({ photo: "other" })] });
      await act(() => rig.develop.getState().commitEdit("Paste Settings"));
      await waitFor(() => expect(fillSpots()).toHaveLength(1));
      const { history } = rig.develop.getState();
      act(() => rig.develop.setState({ params: history[0].params, historyIndex: 0 }));
      await settle();
      expect(fillSpots()).toHaveLength(1);
      expect(stampOf("s1")?.photo).toBe("other");
    });
  });
});
