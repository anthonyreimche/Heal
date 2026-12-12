// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The heal tool on the canvas: the canvas tool this extension holds while the
// panel's Heal button is on. A click or drag paints a spot; letting go picks
// its source from the whole painted region. A spot's outline moves it, its
// source's outline resamples it. Spots live in source UV and are drawn through
// core's overlay mapping onto the region the canvas shows.

import type { ComponentType, PointerEvent as ReactPointerEvent } from "react";
import { React, api } from "./rt";
import type { BrushDab, CanvasTool, OverlayRect, RetouchSpot } from "./safelight";
import { findHealSource, healColorOffset, strokeColorOffset } from "./heal-source";
import { regionAnchor, sourceInFrame, spotRegion } from "./heal-region";
import { placeSource } from "./new-source";
import { MAX_RBRUSH } from "./stages";
import { fillOf, fillSpot, refillIfSized } from "./fills";
import { addSpot, healTool, removeSpot, selectedSpot, setHealTool, setSpotSetting, updateSpot, useHealTool } from "./state";

type Rect = OverlayRect;

let idSeq = 0;
const genId = (p: string) => `${p}-${Date.now().toString(36)}-${idSeq++}`;

type Point = { x: number; y: number };
type ScreenMap = (u: number, v: number) => Point;

// Trace the outer boundary of a union of circles as a single SVG path, so a
// brush stroke shows one outline instead of one ring per dab. Marching squares
// over a coverage field: inside where any circle contains the node. Adjacent
// cells share crossing points exactly, so the emitted segments form a
// continuous outline (round caps hide the seams). `cell` is the grid step in
// the circles' space; `map` takes that space to the screen.
export function unionOutlinePath(
  circles: { x: number; y: number; r: number }[],
  cell = 4,
  map: (x: number, y: number) => Point = (x, y) => ({ x, y }),
): string {
  if (circles.length === 0) return "";
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of circles) {
    minX = Math.min(minX, c.x - c.r);
    minY = Math.min(minY, c.y - c.r);
    maxX = Math.max(maxX, c.x + c.r);
    maxY = Math.max(maxY, c.y + c.r);
  }
  minX -= cell; minY -= cell; maxX += cell; maxY += cell;
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell));
  const rows = Math.max(1, Math.ceil((maxY - minY) / cell));
  // Signed field at a grid node: > 0 inside the union (max of r^2 - dist^2).
  const fieldAt = (gx: number, gy: number) => {
    const px = minX + gx * cell, py = minY + gy * cell;
    let v = -Infinity;
    for (const c of circles) {
      const dx = px - c.x, dy = py - c.y;
      const s = c.r * c.r - (dx * dx + dy * dy);
      if (s > v) v = s;
    }
    return v;
  };
  // Cache one row of node values at a time to avoid re-evaluating the field.
  let parts = "";
  let prevRow = new Float64Array(cols + 1);
  for (let i = 0; i <= cols; i++) prevRow[i] = fieldAt(i, 0);
  for (let j = 0; j < rows; j++) {
    const nextRow = new Float64Array(cols + 1);
    for (let i = 0; i <= cols; i++) nextRow[i] = fieldAt(i, j + 1);
    const y0 = minY + j * cell, y1 = y0 + cell;
    for (let i = 0; i < cols; i++) {
      const v00 = prevRow[i], v10 = prevRow[i + 1];
      const v01 = nextRow[i], v11 = nextRow[i + 1];
      const code =
        (v00 >= 0 ? 1 : 0) | (v10 >= 0 ? 2 : 0) | (v11 >= 0 ? 4 : 0) | (v01 >= 0 ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const x0 = minX + i * cell, x1 = x0 + cell;
      const T = (): [number, number] => [x0 + (v00 / (v00 - v10)) * cell, y0];
      const R = (): [number, number] => [x1, y0 + (v10 / (v10 - v11)) * cell];
      const B = (): [number, number] => [x0 + (v01 / (v01 - v11)) * cell, y1];
      const L = (): [number, number] => [x0, y0 + (v00 / (v00 - v01)) * cell];
      const seg = (a: [number, number], b: [number, number]) => {
        const p = map(a[0], a[1]), q = map(b[0], b[1]);
        parts += `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      };
      switch (code) {
        case 1: case 14: seg(L(), T()); break;
        case 2: case 13: seg(T(), R()); break;
        case 3: case 12: seg(L(), R()); break;
        case 4: case 11: seg(R(), B()); break;
        case 6: case 9: seg(T(), B()); break;
        case 7: case 8: seg(L(), B()); break;
        case 5: seg(L(), T()); seg(R(), B()); break;
        case 10: seg(T(), R()); seg(B(), L()); break;
      }
    }
    prevRow = nextRow;
  }
  return parts;
}

/** A disc as drawn on screen: centre, semi-axes in px, turn in degrees. */
interface ScreenDisc {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
}

// Where the photo's disc of radius r (image-height units) at (sx, sy) lands on
// screen. The transform scales each axis on its own (Aspect, Perspective), so a
// disc that heals round in the photo can be an ellipse on screen: its axes are
// the singular values of the map the disc's two radii go through.
function discOnScreen(toScreen: ScreenMap, sx: number, sy: number, r: number, imageAspect: number): ScreenDisc {
  const c = toScreen(sx, sy);
  const ex = toScreen(sx + r / imageAspect, sy);
  const ey = toScreen(sx, sy + r);
  const m00 = ex.x - c.x, m01 = ey.x - c.x, m10 = ex.y - c.y, m11 = ey.y - c.y;
  const e = (m00 + m11) / 2, f = (m00 - m11) / 2, g = (m10 + m01) / 2, h = (m10 - m01) / 2;
  const q = Math.hypot(e, h), w = Math.hypot(f, g);
  const angle = ((Math.atan2(g, f) + Math.atan2(h, e)) / 2) * (180 / Math.PI);
  return { x: c.x, y: c.y, rx: q + w, ry: Math.abs(q - w), angle };
}

const ellipseAt = (x: number, y: number, rx: number, ry: number, angle: number) => ({
  cx: x,
  cy: y,
  rx,
  ry,
  transform: `rotate(${angle} ${x} ${y})`,
});

// Traced brush outlines, keyed by spot: the store replaces a spot object on
// every edit, and core hands over a new toScreen whenever the view or the
// photo's geometry changes, so the map it was traced through is the view.
const outlineCache = new WeakMap<RetouchSpot, { map: ScreenMap; path: string }>();

const HIT = 13; // px handle hit radius (generous grips)

type DragKind = "spot-dst" | "spot-src" | "paint";

interface DragState {
  kind: DragKind;
  id: string;
  downSrc: { x: number; y: number };
  lastDab?: { x: number; y: number };
  dabs?: BrushDab[];
}

// Where the pointer is over the canvas (layout px), and whether a drag is on.
// Only the ring reads it, so a hover move redraws the ring and nothing else:
// the outlines are traced from every painted dab, the costly part.
interface PointerState {
  at: { x: number; y: number } | null;
  dragging: boolean;
}

function pointerStore() {
  let state: PointerState = { at: null, dragging: false };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(partial: Partial<PointerState>) {
      state = { ...state, ...partial };
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

type PointerStore = ReturnType<typeof pointerStore>;

/** Whether the photo already holds as many brush strokes, besides spot `id`,
 *  as the stage draws. */
function strokesFull(id: string): boolean {
  const strokes = api.stores.useDevelopStore
    .getState()
    .params.retouch.filter((s) => s.id !== id && s.shape === "brush" && s.dabs && s.dabs.length > 0);
  return strokes.length >= MAX_RBRUSH;
}

/** The official brush ring under the pointer, hidden while a drag is on, and
 *  at the centre while a Size or Feather slider is dragged. */
function BrushRings({ pointer }: { pointer: PointerStore }) {
  const { at, dragging } = React.useSyncExternalStore(pointer.subscribe, pointer.get);
  const { size, feather, preview } = useHealTool();
  const { BrushCursor } = api.develop;
  return (
    <>
      {at && !dragging && <BrushCursor at={at} size={size} feather={feather / 100} />}
      {preview && <BrushCursor at="centre" size={size} feather={feather / 100} />}
    </>
  );
}

/** The tool held while the Heal button is on. */
export function HealCanvas(_props: { rect: Rect }) {
  const useDevelopStore = api.stores.useDevelopStore;
  const spots = useDevelopStore((s) => s.params.retouch);
  const { toScreen, toImage, imageAspect } = api.develop.useDevelopOverlay();
  const tool = useHealTool();
  const [pointer] = React.useState(pointerStore);
  const dragRef = React.useRef<DragState | null>(null);
  // Over a spot or a source a press would grab, which then shows the move cursor.
  const [overGrip, setOverGrip] = React.useState(false);

  const frameXY = (e: ReactPointerEvent) => api.develop.framePoint(e.currentTarget, e.clientX, e.clientY);
  const params = () => useDevelopStore.getState().params;
  const spotById = (id: string) => params().retouch.find((sp) => sp.id === id);
  // Spots drawn from a fill, which have no one source to show or grab.
  const filled = React.useMemo(() => new Set(spots.filter((s) => fillOf(s)).map((s) => s.id)), [spots]);

  function hitSpot(px: number, py: number, toImage: ScreenMap): { kind: "spot-dst" | "spot-src"; id: string } | null {
    const p = toImage(px, py);
    // HIT screen px as photo distance, the longer way where the geometry
    // stretches it. Measured once, since a hover tests every dab of every spot.
    const across = toImage(px + HIT, py);
    const down = toImage(px, py + HIT);
    const grip = Math.max(
      Math.hypot((across.x - p.x) * imageAspect, across.y - p.y),
      Math.hypot((down.x - p.x) * imageAspect, down.y - p.y),
    );
    // On the disc as the transform draws it, or near its centre for a tiny one.
    const grabs = (sx: number, sy: number, r: number) => Math.hypot((p.x - sx) * imageAspect, p.y - sy) <= Math.max(r, grip);
    for (let i = spots.length - 1; i >= 0; i--) {
      const s = spots[i];
      // Source: a brush source can be grabbed anywhere on its (offset) shape;
      // a circle source only near its anchor. A fill has none to grab.
      if (filled.has(s.id)) {
        // Its several sources are the fill's, not the spot's.
      } else if (s.shape === "brush" && s.dabs) {
        const ox = s.srcX - s.dstX, oy = s.srcY - s.dstY;
        if (s.dabs.some((d) => grabs(d.x + ox, d.y + oy, d.radius))) return { kind: "spot-src", id: s.id };
      } else if (grabs(s.srcX, s.srcY, s.radius)) {
        return { kind: "spot-src", id: s.id };
      }
      if (s.shape === "brush" && s.dabs) {
        if (s.dabs.some((d) => grabs(d.x, d.y, d.radius))) return { kind: "spot-dst", id: s.id };
      } else if (grabs(s.dstX, s.dstY, s.radius)) {
        return { kind: "spot-dst", id: s.id };
      }
    }
    return null;
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0 || !toScreen || !toImage) return;
    const { x: px, y: py } = frameXY(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const down = toImage(px, py);
    pointer.set({ dragging: true });
    const hit = hitSpot(px, py, toImage);
    if (hit) {
      setHealTool({ selectedSpotId: hit.id });
      dragRef.current = { kind: hit.kind, id: hit.id, downSrc: down };
      return;
    }
    const t = healTool();
    const id = genId("spot");
    // Provisional source offset just so something shows while painting; the
    // real source is chosen on pointer-up from the whole painted region (and
    // can be dragged afterwards).
    const off = Math.max(0.04, t.size * 1.5);
    const firstDab: BrushDab = { x: down.x, y: down.y, radius: t.size, erase: false, feather: t.feather / 100 };
    addSpot({
      id,
      shape: "brush",
      mode: t.mode === "fill" ? "heal" : t.mode,
      visible: true,
      dstX: down.x,
      dstY: down.y,
      srcX: down.x - off / imageAspect,
      srcY: down.y - off,
      radius: t.size,
      feather: t.feather,
      opacity: t.opacity,
      angle: 0,
      scale: 1,
      recolorR: 0,
      recolorG: 0,
      recolorB: 0,
      dabs: [firstDab],
    });
    dragRef.current = { kind: "paint", id, downSrc: down, lastDab: down, dabs: [firstDab] };
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const { x: px, y: py } = frameXY(e);
    pointer.set({ at: { x: px, y: py } });
    const d = dragRef.current;
    if (!d) {
      setOverGrip(!!toScreen && !!toImage && hitSpot(px, py, toImage) !== null);
      return;
    }
    if (!toImage) return;
    const cur = toImage(px, py);
    switch (d.kind) {
      case "paint": {
        const t = healTool();
        const last = d.lastDab ?? d.downSrc;
        const dist = Math.hypot((cur.x - last.x) * imageAspect, cur.y - last.y);
        if (dist >= t.size * 0.25 && d.dabs) {
          // Its second dab makes the spot a stroke, which the stage may have no room to draw.
          if (d.dabs.length === 1 && strokesFull(d.id)) {
            dragRef.current = null;
            pointer.set({ dragging: false });
            removeSpot(d.id);
            api.ui.notify({
              message: api.i18n.t("Heal draws up to {max} brush strokes on a photo. Delete one to paint another.", { max: MAX_RBRUSH }),
              tone: "info",
            });
            break;
          }
          d.dabs.push({ x: cur.x, y: cur.y, radius: t.size, erase: false, feather: t.feather / 100 });
          updateSpot(d.id, { dabs: [...d.dabs] });
          d.lastDab = cur;
        }
        break;
      }
      case "spot-dst": {
        const s = params().retouch.find((sp) => sp.id === d.id);
        if (s) {
          // The spot's anchor stays on the photo, where it can be grabbed
          // again, and its source inside it, as a dragged source ring's does.
          const anchor = regionAnchor(spotRegion(s));
          const dx = Math.min(1 - anchor.x, Math.max(-anchor.x, cur.x - d.downSrc.x));
          const dy = Math.min(1 - anchor.y, Math.max(-anchor.y, cur.y - d.downSrc.y));
          const src = sourceInFrame(s, s.srcX + dx, s.srcY + dy, imageAspect);
          const patch: Partial<RetouchSpot> = {
            dstX: s.dstX + dx,
            dstY: s.dstY + dy,
            srcX: src.x,
            srcY: src.y,
          };
          // A fill is kept from the spot's anchor, so it moves with it until
          // it is filled again where it lands.
          if (s.dabs) patch.dabs = s.dabs.map((db) => ({ ...db, x: db.x + dx, y: db.y + dy }));
          updateSpot(d.id, patch);
          d.downSrc = { x: d.downSrc.x + dx, y: d.downSrc.y + dy };
        }
        break;
      }
      case "spot-src": {
        const s = params().retouch.find((sp) => sp.id === d.id);
        if (s) {
          const at = sourceInFrame(s, s.srcX + cur.x - d.downSrc.x, s.srcY + cur.y - d.downSrc.y, imageAspect);
          const srcX = at.x, srcY = at.y;
          // Kept for a clone too, which the stage draws without it, so Heal blends at once.
          const off =
            s.shape === "brush" && s.dabs
              ? strokeColorOffset(s.dabs, srcX - s.dstX, srcY - s.dstY, imageAspect)
              : healColorOffset(s.dstX, s.dstY, srcX, srcY, s.radius, imageAspect);
          updateSpot(d.id, { srcX, srcY, angle: 0, scale: 1, recolorR: off.r, recolorG: off.g, recolorB: off.b });
          d.downSrc = cur;
        }
        break;
      }
    }
  };

  // Choose the source for a freshly painted spot from its whole painted region
  // rather than the first click. Heal and clone both search; clone weighs
  // matching colour more, since it copies verbatim. Either can be dragged
  // afterwards. The recolour is kept for a clone too, for a switch to Heal.
  // A spot painted in Fill mode skips the search, so letting go costs no
  // more than a frame: it draws from the offset clear of itself until its fill
  // is in.
  function chooseSource(id: string, search: boolean) {
    const s = params().retouch.find((sp) => sp.id === id);
    if (!s) return;
    const region = spotRegion(s);
    const auto = search ? findHealSource(region, s.mode) : null;
    if (auto) {
      updateSpot(id, placeSource(s, auto));
      return;
    }
    // No usable candidate, or none searched for: offset clear of the painted region.
    let rad = s.radius;
    if (region.kind === "brush") {
      const c = regionAnchor(region);
      rad = 0;
      for (const d of region.dabs) rad = Math.max(rad, Math.hypot((d.x - c.x) * imageAspect, d.y - c.y) + d.radius);
    }
    const off = Math.max(0.04, rad * 2.2);
    const at = sourceInFrame(s, s.dstX - off / imageAspect, s.dstY - off, imageAspect);
    updateSpot(id, { srcX: at.x, srcY: at.y });
  }

  const onPointerUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    pointer.set({ dragging: false });
    if (!d) return;
    if (d.kind === "paint") {
      if (d.dabs && d.dabs.length <= 1) updateSpot(d.id, { shape: "circle", dabs: undefined });
      // Decide the source now that the whole stroke is known.
      chooseSource(d.id, healTool().mode !== "fill");
    }
    const changed = spotById(d.id);
    void useDevelopStore.getState().commitEdit("Retouch");
    // The fill comes in after, as a step of its own: a spot painted in Fill
    // mode, or a filled one moved, which is filled again where it lands.
    const fills = d.kind === "paint" ? healTool().mode === "fill" : d.kind === "spot-dst" && !!changed && !!fillOf(changed);
    if (changed && fills) void fillSpot(changed, "Fill Spot");
  };

  const Outlines = memoOutlines();

  return (
    <div
      data-heal-canvas=""
      style={{ position: "absolute", inset: 0, cursor: api.cursors.resolve(overGrip ? "crop-move" : "crosshair"), touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => {
        pointer.set({ at: null });
        setOverGrip(false);
      }}
    >
      {toScreen && (
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
          <Outlines spots={spots} filled={filled} selectedSpotId={tool.selectedSpotId} toScreen={toScreen} imageAspect={imageAspect} />
        </svg>
      )}
      <BrushRings pointer={pointer} />
    </div>
  );
}

interface SpotOutlinesProps {
  spots: RetouchSpot[];
  /** Ids of the spots drawn from a fill. */
  filled: ReadonlySet<string>;
  selectedSpotId: string | null;
  toScreen: ScreenMap;
  imageAspect: number;
}

function SpotOutlines({ spots, filled, selectedSpotId, toScreen, imageAspect }: SpotOutlinesProps) {
  // Traced where the dabs are round, the photo scaled to image-height units,
  // then drawn through the overlay mapping, so the outline is the region it heals.
  const brushOutline = (s: RetouchSpot, dabs: BrushDab[]) => {
    const cached = outlineCache.get(s);
    if (cached?.map === toScreen) return cached.path;
    const circles = dabs.map((db) => ({ x: db.x * imageAspect, y: db.y, r: db.radius }));
    const first = discOnScreen(toScreen, dabs[0].x, dabs[0].y, dabs[0].radius, imageAspect);
    const pxPerUnit = Math.max(first.rx, first.ry) / dabs[0].radius;
    const path = unionOutlinePath(circles, 4 / pxPerUnit, (x, y) => toScreen(x / imageAspect, y));
    outlineCache.set(s, { map: toScreen, path });
    return path;
  };

  return (
    <>
      {spots.map((s) => {
        const src = toScreen(s.srcX, s.srcY);
        const dst = toScreen(s.dstX, s.dstY);
        const sel = s.id === selectedSpotId;
        const col = "#e0e0e0";
        // A fill copies from several places, none of them its source to show.
        const sourced = !filled.has(s.id);
        if (s.shape === "brush" && s.dabs && s.dabs.length > 0) {
          // One outline for the whole painted region; the source mirrors that
          // exact shape, translated by the source offset (transform is affine).
          const outline = brushOutline(s, s.dabs);
          const dx = src.x - dst.x, dy = src.y - dst.y;
          return (
            <g key={s.id} data-spot={s.id}>
              {sourced && (
                <>
                  <line x1={src.x} y1={src.y} x2={dst.x} y2={dst.y} stroke={col} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
                  <path d={outline} fill="none" stroke={col} strokeWidth={1} strokeDasharray="2 2" strokeLinecap="round" strokeLinejoin="round" opacity={0.8} transform={`translate(${dx} ${dy})`} />
                </>
              )}
              <path d={outline} fill="none" stroke={col} strokeWidth={sel ? 2 : 1.2} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        }
        const srcDisc = discOnScreen(toScreen, s.srcX, s.srcY, s.radius, imageAspect);
        const dstDisc = discOnScreen(toScreen, s.dstX, s.dstY, s.radius, imageAspect);
        return (
          <g key={s.id} data-spot={s.id}>
            {sourced && (
              <>
                <line x1={src.x} y1={src.y} x2={dst.x} y2={dst.y} stroke={col} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />
                <ellipse {...ellipseAt(src.x, src.y, srcDisc.rx, srcDisc.ry, srcDisc.angle)} fill="none" stroke={col} strokeWidth={1} strokeDasharray="2 2" />
              </>
            )}
            <ellipse {...ellipseAt(dst.x, dst.y, dstDisc.rx, dstDisc.ry, dstDisc.angle)} fill="none" stroke={col} strokeWidth={sel ? 2 : 1.2} />
          </g>
        );
      })}
    </>
  );
}

let MemoOutlines: ComponentType<SpotOutlinesProps> | null = null;

// Memoised: a redraw of the canvas that changes nothing it shows (the tool's
// settings) leaves it alone, and the traced brush outlines are cached by spot.
// Made on first use, with the React the host injects.
const memoOutlines = () => (MemoOutlines ??= React.memo(SpotOutlines));

const STEP_LABELS = { size: "Spot Size", feather: "Spot Feather", opacity: "Spot Opacity" } as const;

// Whether the tool takes the brush shortcut `action`; with `run`, take it, on
// what the panel shows: the selected spot (one step each) or new spots'
// settings. Feather and opacity are kept in percent, as a spot holds them;
// there is no flow.
function brushAction(action: string, run: boolean): boolean {
  const spot = selectedSpot();
  const t = healTool();
  const now = spot
    ? { size: spot.radius, feather: spot.feather / 100, opacity: spot.opacity / 100 }
    : { size: t.size, feather: t.feather / 100, opacity: t.opacity / 100 };
  const step = api.develop.brush.step(action, now);
  if (!step || step.key === "flow") return false;
  if (run) {
    setSpotSetting(step.key, step.key === "size" ? step.value : step.value * 100);
    if (spot) {
      void api.stores.useDevelopStore.getState().commitEdit(STEP_LABELS[step.key]);
      refillIfSized(spot.id, step.key);
    }
  }
  return true;
}

// Core's Delete-key action for the held tool's selected part. Claimed whenever
// the tool is held, as the armed mask tools do: left to core, Delete with no
// spot selected (just after deleting one, say) would offer to remove the photo.
const DELETE_ACTION = "mask.delete";

function deleteAction(run: boolean): boolean {
  const spot = selectedSpot();
  if (run && spot) {
    removeSpot(spot.id);
    void api.stores.useDevelopStore.getState().commitEdit("Delete Spot");
  }
  return true;
}

const toolAction = (action: string, run: boolean): boolean =>
  action === DELETE_ACTION ? deleteAction(run) : brushAction(action, run);

/** The tool held while the Heal button is on. The official brush shortcuts set
 *  the size, feather and opacity of the selected spot, or of new spots with
 *  none selected; Delete removes the selected spot, and does nothing with
 *  none; Escape drops the selection. */
export const HEAL_TOOL: CanvasTool = {
  overlay: HealCanvas,
  zoomable: true,
  onEscape: () => setHealTool({ selectedSpotId: null }),
  onAction: (action) => toolAction(action, true),
  wants: (action) => toolAction(action, false),
};
