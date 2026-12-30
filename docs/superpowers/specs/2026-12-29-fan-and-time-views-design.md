# Fan and Time views — design

## Goal
Two alternative ancestor views next to the tree: a **Fan** (one ring per generation, showing
where lines are filled, missing or continue past the edge) and **Time** (each ancestor placed
by birth year). Built in that order on shared parts. No new dependencies.

## Shared
- A Tree / Fan / Time switch in the person page toolbar. The view lives in the URL
  (`?view=fan`, `?view=time`; none = tree), so it is shareable and survives re-centering,
  search and back/forward. Unknown values fall back to the tree.
- Fan and Time share one "Up" depth: 3-10 or all, default 8 (`CHART_DEPTH_OPTIONS`,
  `DEFAULT_CHART_DEPTH`). "Down" and "Collapse repeats" only show for the tree.
- Header: "Showing X of Y generations · N of M ancestors". M counts each person once.
- Clicking a person selects them: the details panel shows them, with a "Center here" button.
  The chart does not move. Tree view keeps its click-to-center.
- Mouse: drag to pan, wheel to zoom. Touch: drag and pinch. Buttons: +, -, fit. Double-click
  is not used.
- Hover shows a tooltip: name, years, birthplace, and how many places they fill if several.
- No known ancestors: a short message instead of a chart.

## Fan
- 240 degrees, centered person in the middle, father's side left and mother's right. A parent
  with unknown sex takes whichever slot is free.
- Each generation is a faint ring. A known person's missing parent is a dashed, empty slice.
- **Beyond the edge.** Lines that continue past the last ring get a "+N" tab outside the rim,
  N being the most further generations on that branch. Tabs are grouped so there are at most
  32 (one per generation-5 branch). Tooltip: how many more generations and ancestors.
  Clicking re-centers on that branch's generation-5 person (at depth 5 or less, on the edge
  person). A line that simply ends gets no tab.
- "All" past 10 generations sizes branches by the lines they hold, keeping the two halves
  equal, because equal splits would be far thinner than a pixel.
- The legend lists areas by how many shown ancestors they have; Other and Not recorded last.
- Color by birthplace area (default) or by father's / mother's side.
- A person filling several places gets a gold edge everywhere; hovering lights up all of them.

## Birthplace areas
- `birthArea(place, areas)` maps a place string to an area. By default: the last
  comma-separated part once a trailing country is dropped ("Village, Parish, Country" ->
  "Parish").
- An optional `BIRTH_AREAS` in `config.js` names areas explicitly: strings, or
  `{ name, match: [...] }` for alternative spellings. The match latest in the string wins,
  because the larger area comes last. No record is changed.
- The eight areas with most people in the whole dataset get the eight palette colors, so an
  area keeps its color whoever is centered. The rest are "Other"; no place is "Not recorded".
- Eight colors cannot all be told apart by every color-blind reader, so color is never the
  only cue: the tooltip names the place, and hovering a legend entry highlights its slices.

## Time
- Vertical axis is birth year, oldest at the top. A dot per person, a line from each child to
  each parent. Each ancestor is drawn once, so lines meet where cousins married.
- Father left of mother. Branches are packed as tightly as their dots allow.
- Hollow dot: no recorded birth year, placed from children and parents (30 years a
  generation). If nobody has a year there is no axis, only generation order.
- Color by the four grandparent lines; an ancestor on more than one line is neutral.
- Gold ring: reached in more than one way, also within one grandparent's line; the legend
  gives the count.
- "+N" above a dot: that line continues N more generations. Clicking it re-centers there.
- Names appear where there is room, nearest generations first, more as you zoom in.
- Selecting a person lights up every line from them down to the centered person.

## Testing
Unit tests for the pure layout and data functions; component tests for selection, tabs,
legend, header and switch; headless Chrome screenshots at desktop and phone sizes.
The sample family gains fictional ancestors so both views have something to show.
