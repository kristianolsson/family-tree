import { birthYear } from './ancestry.js';
import { primaryName } from './formatDate.js';

// "1851-1928", "b. 1851", "d. 1928" or ''.
export function lifeYears(person) {
  const born = birthYear(person);
  const died = birthYear({ birth: person?.death });
  if (born && died) return `${born}–${died}`;
  if (born) return `b. ${born}`;
  return died ? `d. ${died}` : '';
}

// The name someone goes by: a recorded variant made of some of the words in
// their full name ("Maria Berg" for "Anna Maria Berg"), or null.
function everydayName(person, name) {
  const words = name.split(/\s+/);
  const variants = person.names
    .map((n) => n.value.trim().split(/\s+/))
    .filter((v) => v.length >= 2 && v.length < words.length && v.at(-1) === words.at(-1) && v.every((w) => words.includes(w)))
    .sort((a, b) => a.length - b.length);
  return variants[0]?.join(' ') ?? null;
}

// The everyday name if there is one, else the full name, shortened to `max`
// characters; '' if even a shortened one would be unreadable.
export function fitName(person, max) {
  const full = primaryName(person);
  const name = everydayName(person, full) ?? full;
  if (name.length <= max) return name;
  const words = name.split(/\s+/);
  const [given] = words;
  const short = words.length > 2 ? `${given} ${words.at(-1)}` : name;
  if (short.length <= max) return short;
  if (given.length <= max && max < 9) return given;
  return max >= 4 ? `${short.slice(0, max - 1).trimEnd()}…` : '';
}
