import { collectAncestors } from './ancestorMap.js';
import { buildAncestry } from './ancestry.js';

export const FAN_SWEEP = 240;
export const CENTER_RADIUS = 46;
const RING_WIDTHS = [46, 46, 46, 84, 84, 78, 70, 58, 44, 44];
// Tabs outside the rim are grouped by this generation, so at most 32 of them.
const TAB_GENERATION = 5;

const ringEdges = [CENTER_RADIUS];
for (const width of RING_WIDTHS) ringEdges.push(ringEdges.at(-1) + width);

// Degrees clockwise from straight up.
function angles(gen, index) {
  const step = FAN_SWEEP / 2 ** gen;
  const a0 = -FAN_SWEEP / 2 + index * step;
  return { a0, a1: a0 + step };
}

function cell(gen, index) {
  return { gen, index, key: `${gen}-${index}`, ...angles(gen, index), r0: ringEdges[gen - 1], r1: ringEdges[gen] };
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
  const cells = ancestry.slots
    .filter((s) => s.gen > 0)
    .map((s) => ({ ...cell(s.gen, s.index), id: s.id, places: ancestry.people.get(s.id).places }));

  const filled = new Set(cells.map((c) => c.key));
  const gaps = ancestry.slots
    .filter((s) => s.gen < depth && s.gen < ancestry.shownGenerations)
    .flatMap((s) =>
      [0, 1]
        .map((side) => cell(s.gen + 1, s.index * 2 + side))
        .filter((g) => !filled.has(g.key))
        .map((g) => ({ ...g, childId: s.id, parent: g.index % 2 ? 'mother' : 'father' }))
    );

  return {
    ancestry,
    cells,
    gaps,
    tabs: buildTabs(model, ancestry, depth),
    rings: Array.from({ length: ancestry.shownGenerations }, (_, i) => ({
      gen: i + 1,
      r0: ringEdges[i],
      r1: ringEdges[i + 1]
    })),
    radius: ringEdges[ancestry.shownGenerations]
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

