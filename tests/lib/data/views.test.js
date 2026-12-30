import { describe, expect, it } from 'vitest';
import { parseView, viewQuery } from '../../../src/lib/data/views.js';
import { fitName, lifeYears } from '../../../src/lib/data/personLabel.js';

describe('views', () => {
  it('falls back to the tree for a missing or unknown view', () => {
    expect([parseView(null), parseView('nope'), parseView('fan')]).toEqual(['tree', 'tree', 'fan']);
  });
  it('adds nothing to the URL for the tree', () => {
    expect([viewQuery('tree'), viewQuery('fan')]).toEqual(['', '?view=fan']);
  });
});

describe('person labels', () => {
  const named = (value) => ({ names: [{ value, type: 'birth' }] });
  it('shortens a name step by step to fit', () => {
    const p = named('Anna Maria Lindqvist');
    expect([fitName(p, 30), fitName(p, 14), fitName(p, 10), fitName(p, 5), fitName(p, 2)]).toEqual([
      'Anna Maria Lindqvist', 'Anna Lindqvist', 'Anna Lind…', 'Anna', ''
    ]);
  });
  it('shortens to the given name a recorded variant uses', () => {
    const p = named('Anna Maria Lindqvist');
    p.names.push({ value: 'Maria Lindqvist', type: 'variant' }, { value: 'Maria Berg', type: 'married' });
    expect(fitName(p, 30)).toBe('Anna Maria Lindqvist');
    expect(fitName(p, 16)).toBe('Maria Lindqvist');
    expect(fitName(p, 6)).toBe('Maria');
  });
  it('formats whichever years are known', () => {
    expect(lifeYears({ birth: { year: '1800' }, death: { date: '1850-01-01' } })).toBe('1800–1850');
    expect(lifeYears({ birth: { year: '1800' }, death: null })).toBe('b. 1800');
    expect(lifeYears({ birth: null, death: { year: '1850' } })).toBe('d. 1850');
    expect(lifeYears({})).toBe('');
  });
});
