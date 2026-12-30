import { collectAncestors } from './ancestorMap.js';

export function birthYear(person) {
  const birth = person?.birth;
  const match = /\d{4}/.exec(birth?.date || birth?.year || '');
  return match ? Number(match[0]) : null;
}

// The father and mother slots of a person. Recorded sex decides; a parent
// whose sex is unknown (or clashes) takes whichever slot is left.
export function parentsOf(model, id) {
  const family = model.familiesById.get(model.childFamilyOf.get(id));
  const parents = (family?.partners || []).filter((p) => p && model.peopleById.has(p)).slice(0, 2);
  const sexOf = (p) => model.peopleById.get(p).sex;
  let father = parents.find((p) => sexOf(p) === 'M') ?? null;
  let mother = parents.find((p) => p !== father && sexOf(p) === 'F') ?? null;
  for (const p of parents) {
    if (p === father || p === mother) continue;
    if (!father) father = p;
    else mother = p;
  }
  return { father, mother };
}

// Everything the ancestor charts need to know about `rootId`'s ancestry.
// `slots` has one entry per place in the pedigree down to that depth, or every one for 'all' (a repeated
// ancestor fills several): `index` counts from the father's side, so a slot's
// parents sit at 2 * index and 2 * index + 1 one generation further back.
// `people` has one entry per person shown, at their nearest generation.
export function buildAncestry(model, rootId, depthOption) {
  const depth = depthOption === 'all' ? Infinity : depthOption;
  const slots = [];
  const people = new Map();

  function visit(id, gen, index, path) {
    if (!id || path.has(id)) return;
    slots.push({ id, gen, index });
    const entry = people.get(id) || { id, gen, places: 0, lines: new Set() };
    entry.gen = Math.min(entry.gen, gen);
    entry.places += 1;
    // Grandparent lines 0-3; a parent belongs to both of their own parents'.
    if (gen >= 2) entry.lines.add(Math.floor(index / 2 ** (gen - 2)));
    else if (gen === 1) entry.lines.add(index * 2).add(index * 2 + 1);
    people.set(id, entry);
    if (gen >= depth) return;
    const { father, mother } = parentsOf(model, id);
    const next = new Set(path).add(id);
    visit(father, gen + 1, index * 2, next);
    visit(mother, gen + 1, index * 2 + 1, next);
  }
  visit(rootId, 0, 0, new Set());

  // Generations recorded above a person, following their longest line.
  const heights = new Map();
  function heightOf(id) {
    if (heights.has(id)) return heights.get(id) ?? -1;
    heights.set(id, null); // being measured: a loop back here adds nothing
    const { father, mother } = parentsOf(model, id);
    const height = Math.max(0, ...[father, mother].filter(Boolean).map((p) => heightOf(p) + 1));
    heights.set(id, height);
    return height;
  }

  return {
    rootId,
    slots,
    people,
    heightOf,
    shownAncestors: people.size - 1,
    totalAncestors: collectAncestors(model, rootId).filter((id) => model.peopleById.has(id)).length,
    shownGenerations: Math.max(...slots.map((s) => s.gen)),
    totalGenerations: heightOf(rootId)
  };
}
