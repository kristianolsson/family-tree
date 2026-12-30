import { collectAncestors } from './ancestorMap.js';
import { buildAncestry } from './ancestry.js';

export const FAN_SWEEP = 240;
export const CENTER_RADIUS = 46;
const RING_WIDTHS = [46, 46, 46, 84, 84, 78, 70, 58, 44, 44];
// Tabs outside the rim are grouped by this generation, so at most 32 of them.
const TAB_GENERATION = 5;

// Rings past the listed ones keep the last width.
function ringEdge(gen) {
  let edge = CENTER_RADIUS;
  for (let i = 0; i < gen; i++) edge += RING_WIDTHS[Math.min(i, RING_WIDTHS.length - 1)];
  return edge;
}

// With more generations than this, 'all' sizes branches by what they hold:
// equal halves at every step would make the outer slices far too thin to see.
const MAX_EQUAL_GENERATIONS = 10;
// Below 1, so a small branch beside a huge one keeps a usable width.
const SHARE_EXPONENT = 0.5;

// Degrees clockwise from straight up.
function angles(gen, index) {
  const step = FAN_SWEEP / 2 ** gen;
  const a0 = -FAN_SWEEP / 2 + index * step;
  return { a0, a1: a0 + step };
}

function cell(gen, index) {
  return { gen, index, key: `${gen}-${index}`, ...angles(gen, index), r0: ringEdge(gen - 1), r1: ringEdge(gen) };
}

// Angles for every slot, keyed like cells, with each branch's share growing
// with the number of lines in it. The two parents' halves stay equal. When
// only one parent is known the other keeps a sliver, returned as a gap; a
// line that ends altogether just stops.
function weightedAngles(slots) {
  const known = new Set(slots.map((s) => `${s.gen}-${s.index}`));
  const lines = new Map();
  const spans = new Map([['0-0', { a0: -FAN_SWEEP / 2, a1: FAN_SWEEP / 2 }]]);
  const gaps = [];
  const parentKeys = (s) => [0, 1].map((side) => `${s.gen + 1}-${s.index * 2 + side}`);

  const outward = [...slots].sort((a, b) => a.gen - b.gen);
  for (const slot of [...outward].reverse()) {
    const [f, m] = parentKeys(slot).map((k) => (known.has(k) ? lines.get(k) : 0));
    lines.set(`${slot.gen}-${slot.index}`, f || m ? Math.max(f, 1) + Math.max(m, 1) : 1);
  }
  for (const slot of outward) {
    const [fk, mk] = parentKeys(slot);
    if (!known.has(fk) && !known.has(mk)) continue;
    const { a0, a1 } = spans.get(`${slot.gen}-${slot.index}`);
    const [f, m] = [fk, mk].map((k) => (lines.get(k) ?? 1) ** SHARE_EXPONENT);
    const split = a0 + (a1 - a0) * (slot.gen === 0 ? 0.5 : f / (f + m));
    spans.set(fk, { a0, a1: split });
    spans.set(mk, { a0: split, a1 });
    for (const [side, key] of [fk, mk].entries()) {
      if (!known.has(key)) gaps.push({ gen: slot.gen + 1, index: slot.index * 2 + side, childId: slot.id });
    }
  }
  return { spans, gaps };
}

export function polar(angle, radius) {
  const rad = (angle * Math.PI) / 180;
  return { x: radius * Math.sin(rad), y: -radius * Math.cos(rad) };
}

export function slicePath(a0, a1, r0, r1) {
  const at = (a, r) => {
    const { x, y } = polar(a, r);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  };
  const large = a1 - a0 > 180 ? 1 : 0;
  return (
    `M${at(a0, r0)} L${at(a0, r1)} A${r1},${r1} 0 ${large} 1 ${at(a1, r1)} ` +
    `L${at(a1, r0)} A${r0},${r0} 0 ${large} 0 ${at(a0, r0)} Z`
  );
}

export function buildFan(model, rootId, depth) {
  const ancestry = buildAncestry(model, rootId, depth);
  const weighted = ancestry.shownGenerations > MAX_EQUAL_GENERATIONS ? weightedAngles(ancestry.slots) : null;
  const place = (gen, index) => ({ ...cell(gen, index), ...weighted?.spans.get(`${gen}-${index}`) });
  const cells = ancestry.slots
    .filter((s) => s.gen > 0)
    .map((s) => ({ ...place(s.gen, s.index), id: s.id, places: ancestry.people.get(s.id).places }));

  const filled = new Set(cells.map((c) => c.key));
  const parentOf = (index) => (index % 2 ? 'mother' : 'father');
  const equalGaps = () => ancestry.slots
    .filter((s) => s.gen < ancestry.shownGenerations)
    .flatMap((s) =>
      [0, 1]
        .map((side) => cell(s.gen + 1, s.index * 2 + side))
        .filter((g) => !filled.has(g.key))
        .map((g) => ({ ...g, childId: s.id, parent: parentOf(g.index) }))
    );
  const gaps = weighted
    ? weighted.gaps.map((g) => ({ ...place(g.gen, g.index), childId: g.childId, parent: parentOf(g.index) }))
    : equalGaps();

  return {
    ancestry,
    cells,
    gaps,
    tabs: buildTabs(model, ancestry, depth),
    rings: Array.from({ length: ancestry.shownGenerations }, (_, i) => ({
      gen: i + 1,
      r0: ringEdge(i),
      r1: ringEdge(i + 1)
    })),
    radius: ringEdge(ancestry.shownGenerations)
  };
}

// One tab per branch whose lines continue past the last ring.
function buildTabs(model, ancestry, depth) {
  const groupGen = Math.min(depth, TAB_GENERATION);
  const groups = new Map();
  for (const slot of ancestry.slots) {
    if (slot.gen !== depth) continue;
    const more = ancestry.heightOf(slot.id);
    if (more === 0) continue;
    const index = slot.index >> (depth - groupGen);
    const group = groups.get(index) || { index, more: 0, edge: new Set() };
    group.more = Math.max(group.more, more);
    group.edge.add(slot.id);
    groups.set(index, group);
  }
  const idAt = new Map(ancestry.slots.map((s) => [`${s.gen}-${s.index}`, s.id]));
  return [...groups.values()]
    .sort((a, b) => a.index - b.index)
    .map(({ index, more, edge }) => {
      const hidden = new Set([...edge].flatMap((id) => collectAncestors(model, id)));
      return {
        key: `${groupGen}-${index}`,
        ...angles(groupGen, index),
        targetId: idAt.get(`${groupGen}-${index}`),
        more,
        people: hidden.size
      };
    });
}

