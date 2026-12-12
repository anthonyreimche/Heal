// A stand-in Safelight API over real React and zustand. The develop store holds
// the crop, straighten, transform, spots and param bag the way core's does and records
// every write. The overlay maps source UV to the screen through a view the test
// sets: a box on screen, the region it shows, and a stretch and turn standing in
// for the photo's geometry; each new view hands out new mapping functions, as
// core's does. The canvas tool is kept as core would keep it, and the source
// pixels are handed out as core hands them. Core's Panel draws its children,
// and core's Slider is a stub that keeps the props it was last rendered with,
// so a test can drive it the way the real one would. The official brush hands
// out the defaults the test asks for, steps without holding to a range (core's
// own tests cover that) and records what it was asked; its ring is a stub that
// keeps the props of each one drawn. Notices are kept as they were raised.
// Shortcuts are kept as registered, bound to their default combo unless the
// test rebinds one, and the app shows the module the test sets. A commit files
// the params as a history step after the current one, and stage texture
// providers are kept as set.

import * as React from "react";
import { vi } from "vitest";
import { create } from "zustand";
import type {
  AppStore,
  BrushCursorProps,
  BrushSettings,
  ButtonProps,
  KeyActionContribution,
  CanvasTool,
  CropRect,
  DevelopOverlayState,
  DevelopParams,
  DevelopState,
  ListProps,
  ModuleId,
  ListRowProps,
  NoticeOptions,
  OverlayPoint,
  OverlayRect,
  PanelContribution,
  PanelProps,
  ProcessingStageContribution,
  SafelightAPI,
  SectionProps,
  SegmentedControlProps,
  SliderProps,
  SourcePixels,
  StackProps,
  StylesheetContribution,
  UITokens,
} from "../../src/safelight";

export type DevelopCall =
  | { setParam: keyof DevelopParams; value: unknown }
  | { setDynParam: string; value: unknown }
  | { commitEdit: string }
  | { resetParams: (keyof DevelopParams)[]; label: string };

export const TOKENS: FakeTokens = {
  surface2: "var(--color-surface-2)",
  textMuted: "var(--color-text-muted)",
};

// Heal reads only these of core's params, so the rest stay out of the fake.
export const PARAMS = {
  crop: { x: 0, y: 0, width: 1, height: 1 },
  straighten: 0,
  transform: {
    perspectiveV: 0,
    perspectiveH: 0,
    aspect: 0,
    scale: 100,
    offsetX: 0,
    offsetY: 0,
    flipH: false,
    flipV: false,
  },
  retouch: [],
} as unknown as DevelopParams;

type FakeTokens = Pick<UITokens, "surface2" | "textMuted">;

export type FakeDevelopState = Pick<
  DevelopState,
  | "params"
  | "paramBag"
  | "photoId"
  | "bypassedPanels"
  | "history"
  | "historyIndex"
  | "setParam"
  | "setDynParam"
  | "commitEdit"
  | "resetParams"
>;

type Develop = SafelightAPI["develop"];

export type StageTextureProvider = NonNullable<Parameters<SafelightAPI["setStageTextureProvider"]>[2]>;

export type FakeUIState = { activeModule: ModuleId };

/** The members of SafelightAPI this fake implements, typed against the real thing. */
type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerPanel" | "registerProcessingStage" | "registerStylesheet" | "registerKeybinding" | "setStageTextureProvider" | "i18n"
> & {
  components: Pick<SafelightAPI["components"], "Panel" | "Slider">;
  stores: { useDevelopStore: AppStore<FakeDevelopState>; useUIStore: AppStore<FakeUIState> };
  keybindings: Pick<SafelightAPI["keybindings"], "getBinding">;
  develop: Pick<Develop, "useDevelopOverlay" | "setCanvasTool" | "useCanvasToolHeld" | "sourcePixels" | "onSourcePixels" | "BrushCursor" | "framePoint"> & {
    brush: Pick<Develop["brush"], "defaults" | "actions" | "step">;
  };
  cursors: Pick<SafelightAPI["cursors"], "resolve">;
  ui: Pick<SafelightAPI["ui"], "Button" | "SegmentedControl" | "Section" | "Stack" | "List" | "ListRow" | "LoadingDots" | "useDelayedFlag" | "notify"> & { tokens: FakeTokens };
};

/** What the canvas shows, as the overlay maps it. */
export interface View {
  /** The box the full image region sits in on screen; null before layout. */
  rect: OverlayRect | null;
  region: CropRect;
  imageAspect: number;
  /** Width over height the geometry stretches the photo by, about its centre. */
  stretch: number;
  /** Degrees the geometry turns the photo by, about its centre. */
  turn: number;
}

export const VIEW: View = {
  rect: { x: 0, y: 0, w: 1000, h: 1000 },
  region: { x: 0, y: 0, width: 1, height: 1 },
  imageAspect: 1,
  stretch: 1,
  turn: 0,
};

// The turn and stretch act where rotation is circular: centred, x scaled by
// the image aspect.
function overlayOf(view: View, nonce: number, screenCalls: (u: number, v: number) => void): DevelopOverlayState {
  const { rect, region, imageAspect: a, stretch: k, turn } = view;
  const unmapped = { rect, imageRect: rect, nonce, region: null, imageAspect: a, zoomScale: 1 };
  if (!rect) return { ...unmapped, toScreen: null, toImage: null, radiusToScreen: null, radiusToImage: null };
  const t = (turn * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const toScreen = (u: number, v: number): OverlayPoint => {
    screenCalls(u, v);
    const X = (u - 0.5) * a, Y = v - 0.5;
    const rx = c * X + s * Y, ry = -s * X + c * Y;
    const tx = (rx * k) / a + 0.5, ty = ry / k + 0.5;
    return {
      x: rect.x + ((tx - region.x) / region.width) * rect.w,
      y: rect.y + ((ty - region.y) / region.height) * rect.h,
    };
  };
  const toImage = (x: number, y: number): OverlayPoint => {
    const tx = region.x + ((x - rect.x) / rect.w) * region.width;
    const ty = region.y + ((y - rect.y) / rect.h) * region.height;
    const rx = ((tx - 0.5) * a) / k, ry = (ty - 0.5) * k;
    const X = c * rx - s * ry, Y = s * rx + c * ry;
    return { x: X / a + 0.5, y: Y + 0.5 };
  };
  const pxPerUnit = rect.w / region.width;
  return {
    ...unmapped,
    region,
    toScreen,
    toImage,
    radiusToScreen: (r) => r * pxPerUnit,
    radiusToImage: (px) => px / pxPerUnit,
  };
}

/** The official brush's defaults as core hands them out. */
export const BRUSH_DEFAULTS: Readonly<BrushSettings> = Object.freeze({ size: 0.08, feather: 0.5, opacity: 1, flow: 1 });

const BRUSH_STEPS: Record<string, { key: keyof BrushSettings; by: number }> = {
  "brush.smaller": { key: "size", by: -0.01 },
  "brush.larger": { key: "size", by: 0.01 },
  "brush.featherDown": { key: "feather", by: -0.05 },
  "brush.featherUp": { key: "feather", by: 0.05 },
  "brush.opacityDown": { key: "opacity", by: -0.1 },
  "brush.opacityUp": { key: "opacity", by: 0.1 },
  "brush.flowDown": { key: "flow", by: -0.1 },
  "brush.flowUp": { key: "flow", by: 0.1 },
};

export interface BrushStepAsked {
  action: string;
  brush: Partial<BrushSettings>;
}

export interface Rig {
  api: SafelightAPI;
  develop: AppStore<FakeDevelopState>;
  overlay: AppStore<DevelopOverlayState>;
  /** Show a new view, merged over the one shown now. */
  setView(view: Partial<View>): void;
  /** Each point the overlay's toScreen mapped, across every view. */
  screenCalls: ReturnType<typeof vi.fn<(u: number, v: number) => void>>;
  calls: DevelopCall[];
  panels: PanelContribution[];
  stages: ProcessingStageContribution[];
  stylesheets: StylesheetContribution[];
  /** Each stage texture's provider, as last set, by "{stageId}.{key}". */
  providers: Map<string, StageTextureProvider>;
  /** The canvas tool this extension holds, or null. */
  held(): CanvasTool | null;
  /** Hand the extension new source pixels, as core does for a new frame. */
  showSource(pixels: SourcePixels): void;
  /** The latest props of each slider drawn in `root`, in document order. */
  sliders(root: ParentNode): SliderProps[];
  /** Each brush step the extension asked core for. */
  brushSteps: BrushStepAsked[];
  /** The props of each official brush ring drawn now that draws something. */
  brushCursors(): BrushCursorProps[];
  /** Interface scale as framePoint applies it. */
  setFrameZoom(zoom: number): void;
  /** Each notice raised, as raised. */
  notices: (string | NoticeOptions)[];
  /** Each shortcut registered, as registered. */
  keybindings: KeyActionContribution[];
  /** Bind action `id` to `combo`, as a rebind in Preferences would. */
  rebind(id: string, combo: string): void;
  ui: AppStore<FakeUIState>;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** Fills `{name}` placeholders the way core does; plural forms aren't needed here. */
const fill = (text: string, values?: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

function Button({ active, variant: _variant, size: _size, full: _full, type = "button", children, ...rest }: ButtonProps) {
  return React.createElement("button", { ...rest, type, "data-active": active ? "true" : undefined }, children);
}

function SegmentedControl({ value, onChange, options }: SegmentedControlProps) {
  return React.createElement(
    "div",
    { "data-segmented": "" },
    options.map((o) =>
      React.createElement(
        "button",
        { key: o.value, type: "button", title: o.title, "data-active": value === o.value ? "true" : undefined, onClick: () => onChange(o.value) },
        o.label,
      ),
    ),
  );
}

function Section({ title, right, children }: SectionProps) {
  return React.createElement(
    "div",
    { "data-section": "" },
    React.createElement("div", { "data-section-title": "" }, title, right),
    children,
  );
}

function Stack({ children, gap }: StackProps) {
  return React.createElement("div", { "data-stack": "", "data-gap": gap }, children);
}

function List({ children, ariaLabel }: ListProps) {
  return React.createElement("ol", { "aria-label": ariaLabel }, children);
}

// Names its eye and ✕ as core's ListRow does, and announces the selected row as
// current on its main button.
function ListRow({ label, selected, current, dimmed, visible = true, onToggleVisible, onRemove, removeLabel, ...rest }: ListRowProps) {
  const text = typeof label === "string" ? label : "";
  const eye = `${visible ? "Hide" : "Show"} ${text}`;
  const remove = removeLabel ?? `Remove ${text}`;
  return React.createElement(
    "li",
    { "data-dimmed": dimmed ? "" : undefined },
    onToggleVisible &&
      React.createElement("button", { type: "button", "aria-label": eye, title: eye, onClick: onToggleVisible }, visible ? "◉" : "○"),
    React.createElement("button", { type: "button", "aria-current": selected || current ? "true" : undefined, ...rest }, label),
    onRemove && React.createElement("button", { type: "button", "aria-label": remove, title: remove, onClick: onRemove }, "×"),
  );
}

export function fakeApi({
  params = {} as Partial<DevelopParams>,
  source = null as SourcePixels | null,
  brushDefaults = BRUSH_DEFAULTS,
  language = "en",
  messages = {} as Record<string, string>,
} = {}): Rig {
  const asked = new Set<string>();
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return fill(messages[key] ?? key, values);
  };
  const calls: DevelopCall[] = [];
  const panels: PanelContribution[] = [];
  const stages: ProcessingStageContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const providers = new Map<string, StageTextureProvider>();
  const tool = create<{ tool: CanvasTool | null }>(() => ({ tool: null }));
  const sourceListeners = new Set<(pixels: SourcePixels) => void>();
  let pixels = source;
  const sliderProps = new Map<number, SliderProps>();
  let nextSlider = 0;
  const brushSteps: BrushStepAsked[] = [];
  const cursors = new Map<number, BrushCursorProps>();
  let nextCursor = 0;
  let frameZoom = 1;
  const notices: (string | NoticeOptions)[] = [];
  const keybindings: KeyActionContribution[] = [];
  const rebinds = new Map<string, string>();
  const ui = create<FakeUIState>(() => ({ activeModule: "develop" }));

  const develop = create<FakeDevelopState>()((set) => ({
    params: { ...PARAMS, ...params },
    paramBag: {},
    photoId: "p",
    bypassedPanels: {},
    history: [],
    historyIndex: -1,
    setParam: (key, value) => {
      calls.push({ setParam: key, value });
      set((s) => ({ params: { ...s.params, [key]: value } }));
    },
    setDynParam: (key, value) => {
      calls.push({ setDynParam: key, value });
      set((s) => ({ paramBag: { ...s.paramBag, [key]: value } }));
    },
    commitEdit: async (label) => {
      calls.push({ commitEdit: label });
      set((s) => {
        const history = [...s.history.slice(0, s.historyIndex + 1), { timestamp: 0, label, params: s.params }];
        return { history, historyIndex: history.length - 1 };
      });
    },
    resetParams: async (keys, label) => {
      calls.push({ resetParams: keys, label });
      set({ params: { ...PARAMS } });
    },
  }));
  const screenCalls = vi.fn<(u: number, v: number) => void>();
  let view = VIEW;
  let nonce = 0;
  const overlay = create<DevelopOverlayState>()(() => overlayOf(view, nonce, screenCalls));

  function Panel({ children, title }: PanelProps) {
    return React.createElement("section", { "aria-label": title }, children);
  }

  function Slider(props: SliderProps) {
    const id = React.useRef(nextSlider++).current;
    sliderProps.set(id, props);
    return React.createElement("div", { "data-slider": id }, `${props.label} ${props.value}`);
  }

  function BrushCursor(props: BrushCursorProps) {
    const id = React.useRef(nextCursor++).current;
    cursors.set(id, props);
    React.useEffect(() => () => void cursors.delete(id), [id]);
    return null;
  }

  function stepBrush(action: string, brush: Partial<BrushSettings>) {
    brushSteps.push({ action, brush: { ...brush } });
    const s = BRUSH_STEPS[action];
    const now = s ? brush[s.key] : undefined;
    return s && now !== undefined ? { key: s.key, value: Math.round((now + s.by) * 1000) / 1000 } : null;
  }

  const members: FakeMembers = {
    version: 1,
    extensionId: "safelight.heal",
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerProcessingStage: (c) => void stages.push(c),
    registerStylesheet: (c) => void stylesheets.push(c),
    registerKeybinding: (c) => void keybindings.push(c),
    setStageTextureProvider: (stageId, key, provide) => {
      if (provide) providers.set(`${stageId}.${key}`, provide);
      else providers.delete(`${stageId}.${key}`);
    },
    keybindings: {
      getBinding: (id) => rebinds.get(id) ?? keybindings.find((k) => k.id === id)?.defaultCombo ?? "",
    },
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: { Panel, Slider },
    stores: { useDevelopStore: develop, useUIStore: ui },
    develop: {
      useDevelopOverlay: () => overlay(),
      setCanvasTool: (t) => tool.setState({ tool: t }),
      useCanvasToolHeld: () => tool((s) => s.tool !== null),
      sourcePixels: () => pixels,
      onSourcePixels: (listener) => {
        sourceListeners.add(listener);
        return () => void sourceListeners.delete(listener);
      },
      brush: { defaults: brushDefaults, actions: Object.keys(BRUSH_STEPS), step: stepBrush },
      BrushCursor,
      framePoint: (el, clientX, clientY) => {
        const r = el.getBoundingClientRect();
        return { x: (clientX - r.left) / frameZoom, y: (clientY - r.top) / frameZoom };
      },
    },
    cursors: { resolve: (token) => ({ crosshair: "crosshair", "crop-move": "move" })[token] ?? "default" },
    ui: {
      tokens: TOKENS,
      Button,
      SegmentedControl,
      Section,
      Stack,
      List,
      ListRow,
      LoadingDots: ({ label }) => React.createElement("span", { "data-loading": "" }, `${label ?? ""}…`),
      // Shows a wait at once; core's waits out its delay first.
      useDelayedFlag: (active) => active,
      notify: (notice) => {
        notices.push(notice);
        return { update: () => {}, close: () => {} };
      },
    },
  };
  const api = members as unknown as SafelightAPI;

  return {
    api,
    develop,
    overlay,
    setView: (next) => {
      view = { ...view, ...next };
      overlay.setState(overlayOf(view, ++nonce, screenCalls));
    },
    screenCalls,
    calls,
    panels,
    stages,
    stylesheets,
    providers,
    held: () => tool.getState().tool,
    showSource: (next) => {
      pixels = next;
      for (const l of sourceListeners) l(next);
    },
    sliders: (root) =>
      [...root.querySelectorAll("[data-slider]")].map((el) => {
        const props = sliderProps.get(Number(el.getAttribute("data-slider")));
        if (!props) throw new Error("a slider without props");
        return props;
      }),
    brushSteps,
    brushCursors: () => [...cursors.values()].filter((c) => c.at !== null),
    setFrameZoom: (zoom) => {
      frameZoom = zoom;
    },
    notices,
    keybindings,
    rebind: (id, combo) => void rebinds.set(id, combo),
    ui,
    asked,
  };
}
