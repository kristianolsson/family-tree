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

// How to shorten a name: a recorded variant made of the same words ("Maria
// Berg" for "Anna Maria Berg") says which given name was used; otherwise the
// first and last word.
function shortForm(person, name) {
  const words = name.split(/\s+/);
  if (words.length <= 2) return name;
  const variants = person.names
    .map((n) => n.value.trim().split(/\s+/))
    .filter((v) => v.length >= 2 && v.length < words.length && v.at(-1) === words.at(-1) && v.every((w) => words.includes(w)))
    .sort((a, b) => a.length - b.length);
  return variants[0]?.join(' ') ?? `${words[0]} ${words.at(-1)}`;
}

// The longest form of a name that fits in `max` characters, or '' if even a
// shortened one would be unreadable.
export function fitName(person, max) {
  const name = primaryName(person);
  if (name.length <= max) return name;
  const short = shortForm(person, name);
  const [given] = short.split(/\s+/);
  if (short.length <= max) return short;
  if (given.length <= max && max < 9) return given;
  return max >= 4 ? `${short.slice(0, max - 1).trimEnd()}…` : '';
}
