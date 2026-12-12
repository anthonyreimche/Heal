# Heal for Safelight

The Develop **Heal** panel: remove dust, spots and blemishes by copying
another part of the photo over them.

- **Heal** turns the tool on. Click to heal a round spot, or drag to paint
  over a longer blemish. Letting go picks a source from the photo: a place
  near the spot whose edges, detail and colour match its surroundings. Circle spots
  can turn and scale their source to follow an edge.
- Drag a spot's outline to move it; drag its dashed source outline to pick
  the source by hand.
- When the picked source copies in something that doesn't belong, such as a
  bird into open water, press **New source** (or `/`) for the selected spot.
  Each press moves its source to another good match in a different part of
  the photo, as one undo step, and after the last it comes back to the first
  pick. Rebind `/` in Preferences ▸ Shortcuts (New heal source).
- **Heal** blends the copy into its surroundings; **Clone** copies it as it
  is. **Fill** builds the spot from many places round it, for a spot no
  single source matches, such as a stroke along a shore lined with birds. It
  takes a moment after you let go. A filled spot shows no source to drag;
  **New source** fills it again another way. A spot keeps its fill through
  undo. Pasted, synced or applied with a preset onto another photo, it heals
  there from one source until you open that photo, which fills it again
  from its own surroundings.
- **Size**, **Feather** and **Opacity** set what new spots take, or change
  the selected spot, brush strokes included. While the tool is on, dragging
  Size or Feather shows the brush at the middle of the photo.
- A photo holds up to 32 spots, 4 of them brush strokes. Once it has 4
  strokes, a drag doesn't paint another; a click still heals a round spot.
- Develop's brush shortcuts work like the sliders while the tool is on: `[`
  and `]` step the size, Shift+`[` and Shift+`]` the feather, and `,` and `.`
  the opacity (by default), of the selected spot or of new spots.
- The list shows each spot: the eye hides it, × deletes it, and a click
  selects it. With the tool on, Delete or Backspace deletes the selected
  spot, and does nothing when none is selected (it never removes the photo
  while the tool is on). **Done** or Escape turns the tool off.

Right-click the panel's header and choose **Reset to defaults** to remove
every spot as one step.

Until Safelight 3.2.0 this panel was built in. It keeps the built-in panel's
id (`core.retouch`), so layouts saved before then keep it where it was. While
Heal is off or uninstalled, photos show without their spots, and Develop says
so for photos that had them.

## Languages

From 3.2.0, on Safelight 3.2.11 or newer, the panel, its notices and the New heal source shortcut's name follow Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Development

```bash
npm install
npm run typecheck
npm run build    # dist/index.js, the file Safelight loads
npm test         # vitest; the bundle checks read dist/, so build first
npm run check    # all three, in that order
```
