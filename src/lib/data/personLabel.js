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

// The longest form of a name that fits in `max` characters, or '' if even a
// shortened one would be unreadable.
export function fitName(person, max) {
  const name = primaryName(person);
  if (name.length <= max) return name;
  const words = name.split(/\s+/);
  const short = words.length > 2 ? `${words[0]} ${words.at(-1)}` : name;
  if (short.length <= max) return short;
  if (words[0].length <= max && max < 9) return words[0];
  return max >= 4 ? `${short.slice(0, max - 1).trimEnd()}…` : '';
}
