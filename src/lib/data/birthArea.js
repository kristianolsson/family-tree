export const OTHER_AREA = 'Other';

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function lastIndexOfWord(text, word) {
  // Only the start must be a word boundary, so "Alpha" also finds "Alphas".
  const matches = [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word.normalize('NFC'))}`, 'giu'))];
  return matches.length ? matches.at(-1).index : -1;
}

// The area (parish, town, region) a birth place belongs to, or null if there
// is no place. `areas` is the optional BIRTH_AREAS from config.js: names, or
// { name, match: [spellings] }. The one mentioned last wins, since places are
// written smallest first. Without it, the last part before the country.
export function birthArea(place, areas) {
  // Same-looking accented letters can be stored in two ways; compare one form.
  const text = place?.normalize('NFC').trim();
  if (!text) return null;
  if (areas?.length) {
    let best = { at: -1, name: OTHER_AREA };
    for (const area of areas) {
      const { name, match = [name] } = typeof area === 'string' ? { name: area } : area;
      for (const word of match) {
        const at = lastIndexOfWord(text, word);
        if (at > best.at) best = { at, name };
      }
    }
    return best.name;
  }
  const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
  return (parts.length > 1 ? parts.at(-2) : parts[0]) ?? null;
}

export function rankAreas(people, areas, limit) {
  const counts = new Map();
  for (const person of people) {
    const area = birthArea(person.birth?.place, areas);
    if (area && area !== OTHER_AREA) counts.set(area, (counts.get(area) || 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([area]) => area);
}
