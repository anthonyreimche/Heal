// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Develop "Heal" panel: the Heal button that holds the canvas, the
// settings new spots take (or the selected spot's), and the photo's spots.
// Until Safelight 3.2.0 it was core's built-in.

import { React, api } from "./rt";
import { HEAL_TOOL } from "./HealCanvas";
import { NEW_SOURCE_ACTION, newSource } from "./new-source";
import { removeSpot, setHealTool, setSpotSetting, updateSpot, useHealTool } from "./state";
import { MAX_RBRUSH, MAX_SPOTS } from "./stages";
import { cls } from "./styles";
import { fillOf, fillSpot, refillIfSized, setFill, useFillPending } from "./fills";

// How long a fill is worked out before the panel says so.
const FILLING_DELAY_MS = 150;

const MODES = [
  { value: "heal", label: "Heal", title: "Blend a copy of one part of the photo into the spot" },
  { value: "clone", label: "Clone", title: "Copy one part of the photo over the spot as it is" },
  {
    value: "fill",
    label: "Fill",
    title: "Fill the spot from several parts of the photo round it, for a spot no single source matches",
  },
] as const;

export function HealPanel() {
  const { Panel, Slider } = api.components;
  const { Button, List, ListRow, LoadingDots, Section, SegmentedControl, Stack } = api.ui;
  const useDevelopStore = api.stores.useDevelopStore;
  const spots = useDevelopStore((s) => s.params.retouch);
  const commitEdit = useDevelopStore((s) => s.commitEdit);
  const active = api.develop.useCanvasToolHeld();
  // A fill being worked out, once it has taken long enough to notice.
  const filling = api.ui.useDelayedFlag(useFillPending(), FILLING_DELAY_MS);
  const tool = useHealTool();
  const brush = api.develop.brush.defaults;
  const t = api.i18n.useT();

  const selected = spots.find((s) => s.id === tool.selectedSpotId) ?? null;
  const sizeVal = Math.round((selected ? selected.radius : tool.size) * 100);
  const featherVal = selected ? selected.feather : tool.feather;
  const opacityVal = selected ? selected.opacity : tool.opacity;
  const modeVal = selected ? (fillOf(selected) ? "fill" : selected.mode) : tool.mode;

  const onSize = (v: number) => {
    setHealTool({ preview: true });
    setSpotSetting("size", v / 100);
  };
  const onFeather = (v: number) => {
    setHealTool({ preview: true });
    setSpotSetting("feather", v);
  };
  const onOpacity = (v: number) => setSpotSetting("opacity", v);
  const onMode = (m: "heal" | "clone" | "fill") => {
    if (selected) {
      if (m === "fill") {
        // Commits when the fill is in.
        void fillSpot(selected, "Spot Mode", undefined, { mode: "heal" });
        return;
      }
      setFill(selected, null);
      updateSpot(selected.id, { mode: m });
      void commitEdit("Spot Mode");
    } else {
      setHealTool({ mode: m });
    }
  };
  const endPreview = (setting: "size" | "feather", label: string) => () => {
    setHealTool({ preview: false });
    if (!selected) return;
    void commitEdit(label);
    refillIfSized(selected.id, setting);
  };

  const newSourceKey = api.keybindings.getBinding(NEW_SOURCE_ACTION);

  const toggleVisibility = (id: string, visible: boolean) => {
    updateSpot(id, { visible: !visible });
    void commitEdit("Spot Visibility");
  };

  return (
    <Panel id="Heal" title={t("Heal")} defaultOpen>
      <div className={cls.panel}>
        <div className={cls.head}>
          <Button
            size="sm"
            active={active}
            title={t("Click or drag · drag the source ring to resample")}
            onClick={() => {
              if (active) {
                api.develop.setCanvasTool(null);
                setHealTool({ selectedSpotId: null }); // deselect so the list collapses
              } else {
                api.develop.setCanvasTool(HEAL_TOOL);
              }
            }}
          >
            {t(active ? "Done" : "Heal")}
          </Button>
          <span className={cls.count} title={t("At most {max} spots, {strokes} of them brush strokes", { max: MAX_SPOTS, strokes: MAX_RBRUSH })}>
            {filling ? <LoadingDots label={t("Filling")} /> : t("{count}/{max} spots", { count: spots.length, max: MAX_SPOTS })}
          </span>
        </div>

        <div className={cls.defaults}>
          <Section
            title={t(selected ? "Editing spot" : "New spot defaults")}
            right={
              selected && (
                <Button
                  size="sm"
                  title={
                    newSourceKey
                      ? t("Try another source for this spot ({key})", { key: newSourceKey })
                      : t("Try another source for this spot")
                  }
                  onClick={newSource}
                >
                  {t("New source")}
                </Button>
              )
            }
          >
            <Stack gap={2}>
              <SegmentedControl
                size="sm"
                value={modeVal}
                onChange={(m) => {
                  const picked = MODES.find((o) => o.value === m);
                  if (picked) onMode(picked.value);
                }}
                options={MODES.map((o) => ({ ...o, label: t(o.label), title: t(o.title) }))}
              />
              <Slider
                label={t("Size")}
                value={sizeVal}
                min={1}
                max={50}
                step={1}
                defaultValue={Math.round(brush.size * 100)}
                onChange={onSize}
                onCommit={endPreview("size", "Spot Size")}
              />
              <Slider
                label={t("Feather")}
                value={featherVal}
                min={0}
                max={100}
                step={1}
                defaultValue={Math.round(brush.feather * 100)}
                onChange={onFeather}
                onCommit={endPreview("feather", "Spot Feather")}
              />
              <Slider
                label={t("Opacity")}
                value={opacityVal}
                min={0}
                max={100}
                step={1}
                defaultValue={Math.round(brush.opacity * 100)}
                onChange={onOpacity}
                onCommit={() => {
                  if (selected) void commitEdit("Spot Opacity");
                }}
              />
            </Stack>
          </Section>
        </div>

        {spots.length > 0 && (
          <List ariaLabel={t("Spots")}>
            {spots.map((s, i) => {
              const visible = s.visible !== false;
              const name = t(fillOf(s) ? "Fill {n}" : s.mode === "clone" ? "Clone {n}" : "Heal {n}", { n: i + 1 });
              return (
                <ListRow
                  key={s.id}
                  label={name}
                  selected={s.id === tool.selectedSpotId}
                  visible={visible}
                  onToggleVisible={() => toggleVisibility(s.id, visible)}
                  onClick={() => {
                    setHealTool({ selectedSpotId: s.id });
                    api.develop.setCanvasTool(HEAL_TOOL);
                  }}
                  onRemove={() => {
                    removeSpot(s.id);
                    void commitEdit("Delete Spot");
                  }}
                  removeLabel={t("Delete {name}", { name })}
                />
              );
            })}
          </List>
        )}
      </div>
    </Panel>
  );
}
