import { birthYear, buildAncestry, parentsOf } from './ancestry.js';

export const PX_PER_YEAR = 3.2;
export const SPACING = 26;
const YEARS_PER_GENERATION = 30;
const ROW = 12;
// How far a dot reaches above and below its own row, in chart units.
const REACH = 12;

export function buildTimeline(model, rootId, depth) {
  const ancestry = buildAncestry(model, rootId, depth);
  const shown = ancestry.people;

  // Walk outward from the center. The first child to reach someone decides
  // where they are placed; later children just get a line to them.
  const order = [rootId];
  const placedParents = new Map();
  const seen = new Set(order);
  const edges = [];
  for (let i = 0; i < order.length; i++) {
    const child = order[i];
    const { father, mother } = parentsOf(model, child);
    const own = {};
    for (const [slot, parent] of [['father', father], ['mother', mother]]) {
      if (!parent || !shown.has(parent) || parent === rootId) continue;
      const repeat = seen.has(parent);
      edges.push({ child, parent, repeat });
      if (repeat) continue;
      seen.add(parent);
      own[slot] = parent;
      order.push(parent);
    }
    placedParents.set(child, own);
  }

  const years = resolveYears(model, order, edges, shown);
  const y = (id) => years.get(id).year * PX_PER_YEAR;
  const xs = placeColumns(rootId, placedParents, y);

  const merges = new Set(edges.filter((e) => e.repeat).map((e) => e.parent));
  const nodes = order.map((id) => {
    const { gen, lines, places } = shown.get(id);
    const { father, mother } = parentsOf(model, id);
    const hidden = gen === depth && [father, mother].some((p) => p && !shown.has(p));
    return { id, gen, lines, places, merges: merges.has(id), ...years.get(id), x: xs.get(id), y: y(id), more: hidden ? ancestry.heightOf(id) : 0 };
  });
  const left = Math.min(...nodes.map((n) => n.x));
  const right = Math.max(...nodes.map((n) => n.x));
  const top = Math.min(...nodes.map((n) => n.y));
  const bottom = Math.max(...nodes.map((n) => n.y));
  return {
    ancestry,
    nodes,
    edges,
    hasYears: nodes.some((n) => !n.estimated),
    bounds: { x: left, y: top, width: right - left, height: bottom - top }
  };
}

function resolveYears(model, order, edges, shown) {
  const known = new Map();
  for (const id of order) {
    const year = birthYear(model.peopleById.get(id));
    if (year != null) known.set(id, year);
  }
  const childrenOf = new Map();
  const parentsShown = new Map();
  for (const { child, parent } of edges) {
    childrenOf.set(parent, [...(childrenOf.get(parent) || []), child]);
    parentsShown.set(child, [...(parentsShown.get(child) || []), parent]);
  }

  const years = new Map();
  for (const id of order) {
    if (known.has(id)) {
      years.set(id, { year: known.get(id), estimated: false });
      continue;
    }
    const childYears = (childrenOf.get(id) || []).map((c) => years.get(c)?.year ?? known.get(c)).filter((v) => v != null);
    const parentYears = (parentsShown.get(id) || []).map((p) => known.get(p)).filter((v) => v != null);
    const before = childYears.length ? Math.min(...childYears) : null;
    const after = parentYears.length ? Math.max(...parentYears) : null;
    let year;
    if (before != null && after != null && after < before) year = Math.round((before + after) / 2);
    else if (before != null) year = before - YEARS_PER_GENERATION;
    else if (after != null) year = after + YEARS_PER_GENERATION;
    else {
      // Only the centered person gets here: count back from any dated ancestor.
      const guesses = [...known].map(([k, v]) => v + shown.get(k).gen * YEARS_PER_GENERATION);
      year = guesses.length ? Math.max(...guesses) : 0;
    }
    years.set(id, { year, estimated: true });
  }
  return years;
}

// Packs branches side by side. Each branch keeps, per row of height, how far
// left and right it reaches; two branches sit as close as their fullest
// shared row allows, so they can interlock where they cover different years.
function placeColumns(rootId, placedParents, y) {
  const offsets = new Map(); // x relative to the child
  const row = (value) => Math.floor(value / ROW);

  function occupy(rows, from, to, x) {
    for (let r = row(Math.min(from, to)); r <= row(Math.max(from, to)); r++) {
      const span = rows.get(r);
      if (!span) rows.set(r, [x, x]);
      else {
        span[0] = Math.min(span[0], x);
        span[1] = Math.max(span[1], x);
      }
    }
  }
  function shifted(rows, dx) {
    return new Map([...rows].map(([r, [a, b]]) => [r, [a + dx, b + dx]]));
  }

  // Returns the rows used by `id`'s branch, with `id` itself at x = 0.
  function layout(id) {
    const { father, mother } = placedParents.get(id);
    let rows = new Map();
    const branch = (parent) => {
      const used = layout(parent);
      // The parent's line runs in its own column for the first part of the way.
      occupy(used, y(parent), y(parent) + (y(id) - y(parent)) * 0.6, 0);
      return used;
    };
    if (father && mother) {
      const left = branch(father);
      const right = branch(mother);
      let gap = SPACING;
      for (const [r, [a]] of right) {
        const other = left.get(r);
        if (other) gap = Math.max(gap, other[1] - a + SPACING);
      }
      offsets.set(father, -gap / 2);
      offsets.set(mother, gap / 2);
      rows = shifted(left, -gap / 2);
      for (const [r, [a, b]] of shifted(right, gap / 2)) {
        const span = rows.get(r);
        rows.set(r, span ? [Math.min(span[0], a), Math.max(span[1], b)] : [a, b]);
      }
    } else if (father || mother) {
      offsets.set(father || mother, 0);
      rows = branch(father || mother);
    }
    occupy(rows, y(id) - REACH, y(id) + REACH, 0);
    return rows;
  }
  layout(rootId);

  const xs = new Map([[rootId, 0]]);
  for (const [child, own] of placedParents) {
    for (const parent of [own.father, own.mother]) {
      if (parent) xs.set(parent, xs.get(child) + offsets.get(parent));
    }
  }
  return xs;
}

export function pathToCenter(edges, id) {
  const path = new Set([id]);
  const queue = [id];
  while (queue.length) {
    const parent = queue.pop();
    for (const edge of edges) {
      if (edge.parent !== parent || path.has(edge.child)) continue;
      path.add(edge.child);
      queue.push(edge.child);
    }
  }
  return path;
}

export const LABEL_SIZE = 11;
export const DOT_RADIUS = 5.5;
const CHAR_WIDTH = LABEL_SIZE * 0.56;

// Dots shrink with their spacing when zoomed out, so neighbours stay apart.
export const dotRadius = (k) => Math.min(DOT_RADIUS, Math.max(2.5, SPACING * k * 0.42));

// Which names and +N badges fit at scale `k`, in screen pixels. Badges go
// first (largest N where they compete), then `priority` people, then those where
// lines merge, then the nearest generations. A priority name may cover other
// dots if there is no free spot, but never another name. Names stay between the `limits` { left, right }.
// Returns id -> { side: 'right' | 'left' | 'above' | 'below' | null, badge: boolean }.
export function placeLabels(nodes, k, priority = new Set(), limits = { left: -Infinity, right: Infinity }) {
  const CELL = 60;
  const radius = dotRadius(k);
  const offset = radius + 4;
  const grid = new Map();
  const cellsOf = ([x0, y0, x1, y1]) => {
    const keys = [];
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
      for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) keys.push(`${cx},${cy}`);
    }
    return keys;
  };
  const add = (box) => {
    for (const key of cellsOf(box)) grid.set(key, [...(grid.get(key) || []), box]);
  };
  const free = (box, ignoreDots = false) =>
    cellsOf(box).every((key) =>
      (grid.get(key) || []).every((o) => (ignoreDots && o.dot) || box[2] <= o[0] || box[0] >= o[2] || box[3] <= o[1] || box[1] >= o[3])
    );

  const labels = new Map();
  for (const n of nodes) {
    labels.set(n.id, { side: null, badge: false });
    add(Object.assign([n.x * k - radius, n.y * k - radius, n.x * k + radius, n.y * k + radius], { dot: true }));
  }
  for (const n of nodes.filter((m) => m.more).sort((a, b) => b.more - a.more)) {
    const box = [n.x * k - 12, n.y * k - radius - 17, n.x * k + 12, n.y * k - radius - 1];
    if (!free(box)) continue;
    add(box);
    labels.get(n.id).badge = true;
  }
  const byImportance = [...nodes].sort((a, b) => priority.has(b.id) - priority.has(a.id) || Boolean(b.merges) - Boolean(a.merges) || a.gen - b.gen);
  for (const n of byImportance) {
    const width = n.name.length * CHAR_WIDTH;
    const [x, y, half] = [n.x * k, n.y * k, LABEL_SIZE / 2];
    // Above a +N badge if there is one.
    const up = y - radius - 3 - (labels.get(n.id).badge ? 17 : 0);
    const down = y + radius + 3;
    const spots = {
      right: [x + offset, y - half, x + offset + width, y + half],
      left: [x - offset - width, y - half, x - offset, y + half],
      above: [x - width / 2, up - LABEL_SIZE, x + width / 2, up],
      below: [x - width / 2, down, x + width / 2, down + LABEL_SIZE]
    };
    const find = (sides, ignoreDots) =>
      sides.find((s) => spots[s][0] >= limits.left && spots[s][2] <= limits.right && free(spots[s], ignoreDots));
    const side =
      find(['right', 'left', 'above', 'below']) ??
      (priority.has(n.id) ? find(['above', 'below', 'right', 'left'], true) : null) ??
      null;
    if (!side) continue;
    add(spots[side]);
    labels.get(n.id).side = side;
  }
  return labels;
}

const TICK_STEPS = [10, 20, 50, 100, 200, 500];

// Round years between `from` and `to`; `pxPer20` is the height of 20 years on screen.
export function yearTicks(from, to, pxPer20) {
  const step = TICK_STEPS.find((s) => (s / 20) * pxPer20 >= 45) ?? TICK_STEPS.at(-1);
  const ticks = [];
  for (let year = Math.ceil(from / step) * step; year <= to; year += step) ticks.push(year);
  return ticks;
}
