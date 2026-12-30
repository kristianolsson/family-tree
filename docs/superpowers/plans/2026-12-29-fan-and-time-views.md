# Fan and Time Views Implementation Plan

**Goal:** Fan and Time ancestor views beside the tree, switchable in the toolbar.

**Architecture:** Pure functions compute ancestry facts and layouts from the renderer-agnostic
model; Svelte components draw them as SVG inside a shared pan/zoom canvas. The tree view and
its renderer seam are untouched.

**Tech Stack:** SvelteKit 2 / Svelte 5, vitest + testing-library. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-fan-and-time-views-design.md`

Executed inline by the author of the plan, so tasks give interfaces and test cases rather
than full code listings.

## Global Constraints
- Public template: no real names, places or counts. Sample data is fictional.
- `family-chart` stays in `TreeView.svelte` / `treeViewAdapter.js`; `leaflet` in `MapView.svelte`.
- `npm test` and `npm run build` pass at the end of every task. No attribution lines.

## Task 1: Ancestry facts and birth areas
- `src/lib/data/ancestry.js`: `parentsOf(model, id) -> { father, mother }`;
  `buildAncestry(model, rootId, depth) -> { people: Map<id, { id, gen, sides }>, slots, shownGenerations,
  totalGenerations, totalAncestors, heightOf(id) }`; `birthYear(person) -> number | null`.
- `src/lib/data/birthArea.js`: `birthArea(place, areas)`, `rankAreas(people, areas, limit)`.
- Tests: father/mother slotting, unknown sex, repeats counted once, cycles end, depth cap,
  heights; area fallback, aliases, last match wins.

## Task 2: Fan
- `src/lib/data/fanLayout.js`: `buildFan(model, rootId, depth) -> { cells, gaps, tabs, radius }`.
- `src/lib/components/ChartCanvas.svelte` (pan/zoom/fit), `ChartTooltip.svelte`,
  `FanView.svelte`.
- Tests: slot angles, gaps, tab grouping and N, no tab for a line that ends; component
  click, tab click, legend, repeat highlight.

## Task 3: View switch and panel
- `ViewSwitch.svelte`, `src/lib/data/views.js` (`parseView`, `viewQuery`), person page wiring,
  "Center here" in `PersonPanel`, config constants.

## Task 4: Time
- `src/lib/data/timeLayout.js`: `buildTimeline(model, rootId, depth) -> { nodes, edges, bounds, hasYears }`,
  `placeLabels(nodes, scale)`, `yearTicks(...)`.
- `TimeView.svelte`. Tests: unique nodes, merged lines, estimated years, no overlaps, path to center.

## Task 5: Sample data, docs, visual check, demo
- Fictional ancestors, places, README + ARCHITECTURE, screenshots, `npm run deploy:demo`.

## Task 6: Sync into the derived repo
- `npm run sync`, `BIRTH_AREAS` in its `config.js`, screenshots, build.
