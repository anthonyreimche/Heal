# Fill from surroundings

Heal 3.1.2 adds a third mode beside Heal and Clone: **Fill**. Some spots have no clean
single shifted copy in reach. Examples on the rig photo: a large spot over a mountain
peak, and a water stroke along a shore lined with penguins. A fill builds the spot from
many places instead.

## What a fill is

A fill is a map laid over the spot, on the heal search level.

- For each map pixel, the fill keeps the offset its copy comes from.
- Each spot also has a coarse grid of colour shifts, one per 4 × 4 map pixels.

The stage draws the photo itself at full size from those offsets, so detail is the
photo's own at any zoom and in export. It blends the four map pixels about each point,
and reads once a place that two of them share. It then adds the colour shift, blended
bilinearly.

## How it is found

The search lives in `src/heal-fill.ts` and `src/fill-completion.ts`.

1. **Level.** The search uses the finest level of the heal search image where the map
   covers at most 160 × 160 pixels.
2. **Completion.** The blemish is completed by patch-based expectation-maximization with
   a PatchMatch search, coarse to fine:
   - Levels halve until no blemish pixel is more than 3 pixels from the edge, so a thin
     stroke gets as many halvings as a round spot.
   - The coarsest level is filled from the rim inward. Each pixel takes the centre of
     the best-matching patch clear of the blemish, using a masked squared difference
     and trying every candidate. A mean of the rim would start the rounds from a blur
     that smooth sky then matches best.
   - Votes are weighted by how well each patch matches.
3. **Map.** Every map pixel takes the source of its own patch's match. Where the photo
   as it was shows (the feather and the band round the spot), a pixel finds itself, so
   the copy fades into the photo without a seam.
4. **Shades.** Each shade cell's shift is the mean difference between the completed
   photo and the copy, over the cell's drawn pixels. The shift is carried across cells
   that draw nothing.
5. **Clearance.** No copy reads the blemish or leaves the photo.

The search is deterministic for a given seed. Export reads only what is stored, so it
matches the live view.

- **Ranking.** Every spot is filled from 4 seeds. Each fill is scored by how visible its
  seams are (`fillSeams`): wherever two neighbouring drawn pixels copy from different
  places, the score adds how unlike the two copies are at both pixels. The cheapest
  fill is taken, and New source steps through the rest in cost order.
- **Where it runs.** The search runs in a Web Worker (`fill-worker.ts`, built inline
  into the bundle as Lens Blur's depth worker is), which holds its own copy of the
  search image.
- **On release.** The spot is added at once, as a heal from an offset clear of itself.
  The panel's count reads "Filling…" (core's `LoadingDots`, shown through
  `useDelayedFlag`). When the fills come in, the cheapest is laid on the spot as its own
  step ("Fill Spot"), but only if the spot still covers the same pixels of the same
  photo. An undo, a move or another photo lets the answer go.
- **Timing in the app** (rig photo): no main-thread task of 50 ms or more on release,
  and no frame over 20 ms between release and the fill landing. The fill is in after
  0.5–0.9 s.

## Where it is stored, and how it is drawn

- **Storage.** The fill is plain JSON in the spot's own `bag`, under
  `safelight.heal.retouch.fill` (`src/fill-data.ts`):
  - offsets as Int16 runs in base64;
  - shades as Int8 steps in base64;
  - the map's place relative to the spot's anchor, so a dragged spot carries its fill;
  - about 25 KB for a large stroke.
- **Core seam.** `RetouchSpot.bag` keeps extension data through `normalizeParams`, so
  the fill travels with the spot through undo, presets, Copy and Paste Settings and
  sync. This seam needs Safelight 3.2.10, which is why minApp is 3.2.10.
- **Drawing.** The stage's `derive` lays every spot's fill end to end in one RGBA16F
  `photo` texture, `uFillTex`, 1024 texels a row:
  - a circle's block start goes in `uSpotC.w`;
  - a stroke's block start and anchor go in `uRetouchFill`;
  - `uFillVersion` changes with the content, so the patched source is redrawn when only
    a fill changes.
- **Cost.** The stage adds 5 uniform rows and two texture units, against 222 rows in
  the first draft. A drag keeps the same texture object, so nothing but the anchor is
  sent again.
- **Shader.** A fill pixel reads at most 16 texels: the photo's owner key, 3 of the
  block head, 4 offsets, 4 shade cells and up to 4 copies. A circle heal's membrane
  reads 161. A test pins this budget.
- **No limit.** There is no limit on fills beyond the photo's 32 spots and 4 strokes.

## A fill belongs to one photo and one spot

A fill copies from places on the photo it was worked out on, so on any other photo it
copies whatever lies there: blocky patches. Copy and Paste Settings, presets and sync
all carry the spot's bag, so each fill is stamped with what it was made for
(`FillStamp`):

- the photo's id;
- its look: the mean grey of the search image on an 8 by 8 grid. Two looks match
  within a mean of 2 levels, so a new decode of the same file still matches;
- what the spot covered (`coverKey`).

**Drawing.** The stage draws a fill only on the photo that owns it, wherever the frame
is drawn: live view, thumbnails, exports and headless renders.
- Heal gives the stage a per-photo texture, `uFillOwner` (core's `perPhoto`, Safelight
  3.2.7). Each photo's frames draw the variant filed under its id.
- A provider answers that variant with the photo's owner key: two whole numbers, 1 to
  2047, from a hash of the id.
- Each fill block carries its own photo's key in texel 1.
- Where the keys differ, or the photo's variant isn't in yet (opaque black), the spot
  draws as its plain heal from its one source. It never draws the other photo's copies.

**Working it out again.** This happens on the open photo, once its own search image is
in, and again after each commit (a paste, a preset, sync landing on the open photo,
undo and redo). Any fill stamped for another photo, look or cover is filled again in
the worker, as its own "Fill Spot" step.
- Each stale fill is filled again once per session, so an undo back to it leaves it
  (drawn as a plain heal) and keeps the redo.
- A move's release and the check after its commit share one request.
- A photo that is synced or pasted but never opened keeps a plain heal in its exports
  and thumbnails. Working its fills out there would need its search image, which core
  hands over only for the open photo.

**In the app** (2026-12-04): two fills on DSC01318 (the size-20 spot and the rock-face
stroke) were pasted onto the NEF and the CR3.
- Rendered headless before either was opened, each matched the same spots without
  their fills: largest difference 0 (NEF) and 0.0002 (CR3). On DSC01318 the same test
  gives 0.82, so the comparison does see a fill.
- On opening, the NEF's two fills were worked out again 0.7 and 1.5 s after the photo
  opened (CR3: 0.55 and 1.3 s), each as a "Fill Spot" step stamped for that photo.
- No blocky patches showed. Headless renders then drew the new fills, and the CR3's
  export matched live (mean difference 0.86/255).
- Undoing both steps back to Paste Settings filled nothing again; redo brought both
  fills back.

## Offered as an explicit mode, not automatically

Fill is a per-spot choice. Heal, Clone and Fill sit in the panel's segmented control,
and each has a tooltip. The auto pick never switches to Fill, for two reasons:

- On the spots that already came out clean with a single source, a fill was no better
  and sometimes worse. Earlier drafts pasted penguin fragments into plain water.
- Three rounds of source-search tuning found no cost that tells "no single source is
  clean" apart from "the best single source is fine".

## Rig results (2026-12-04)

The six documented spots on DSC01318, in the app, with the cheapest fill against Heal:

| Case | Heal | Fill |
| --- | --- | --- |
| Water stroke x 0.20–0.35 | Penguin reflection | Clean |
| Water stroke x 0.15–0.40 | Headless penguin | Clean |
| Rock-face stroke | Glacier tongue | Clean |
| Left-mountain stroke | Cliff over the slope | Clean |
| Size-20 spot at 0.40, 0.20 | Glacier on the peak | Peak carried on, sky above |
| Size-12 spot at 0.10, 0.45 | Dark ridge | Not clean: a darker disc shows |

Ten new spots and strokes on the other rig photos (CR3, NEF, RAF, RW2), compared on the
search image:

| Photo | Case | Heal | Fill |
| --- | --- | --- | --- |
| CR3 | Leaf at the edge | Clean (faint disc) | Not clean (part of the leaf stays) |
| CR3 | Twig stroke | Not clean (light band, ghost) | Clean |
| NEF | Otter | Clean | Not clean (a dark lump stays) |
| NEF | Shoreline stroke | Clean | Clean |
| RAF | Cloud by a peak | Not clean | Clean |
| RAF | Peak | Not clean (sky blob) | Clean |
| RAF | Sunlit band | Clean | Clean |
| RW2 | Car | Not clean | Not clean |
| RW2 | Pole | Not clean | Not clean |
| RW2 | Treetop against the sky | Not clean | Not clean (smudge) |

The car and pole marks did not cover their objects, so neither mode could clear them.

**Totals.** Heal 4 of 10 clean; Fill 5 of 10. They fail on different spots, which is
why Fill is a mode beside Heal, not a replacement.

**Seed ranking against a fixed seed.** The cheapest seams picked the clean fill wherever
the seeds differed visibly:
- the rock face (only seed 1 was clean, and it was the cheapest);
- the slope (seed 0 pasted penguins and was the dearest);
- the cloud.

A fixed seed 0 fails all three. A fixed seed 1 matched the ranking on every case I
looked at, but that seed was picked by eye on this photo, and the ranking needs no such
pick.

## Open

- A check of the completion's quality across more photos than the rig photo.
- A spot painted in Fill mode skips the single-source search (it would block the
  release for up to about 80 ms). It shows an offset copy for the half second until its
  fill is in.
