import { describe, expect, it } from 'vitest';
import { birthArea, rankAreas } from '../../../src/lib/data/birthArea.js';

describe('birthArea', () => {
  it('drops the country and keeps the largest remaining area', () => {
    expect(birthArea('Village, Parish, Sweden')).toBe('Parish');
    expect(birthArea('Parish, Sweden')).toBe('Parish');
    expect(birthArea('Parish')).toBe('Parish');
  });
  it('returns null without a place', () => {
    expect(birthArea(null)).toBeNull();
    expect(birthArea('  ')).toBeNull();
  });
  it('uses named areas, taking the one mentioned last', () => {
    const areas = ['Alpha', { name: 'Beta', match: ['Beta', 'Old Beta town'] }];
    expect(birthArea('Farm 3:1, Alpha (X), Sweden', areas)).toBe('Alpha');
    expect(birthArea('Alpha, Beta AC', areas)).toBe('Beta');
    expect(birthArea('Old Beta town', areas)).toBe('Beta');
  });
  it('matches whole words from their start, ignoring case', () => {
    expect(birthArea('alphas socken', ['Alpha'])).toBe('Alpha');
    expect(birthArea('Kalpha, Åalpha', ['Alpha'])).toBe('Other');
  });
  it('matches accented letters however they are encoded', () => {
    expect(birthArea('Farm, Sjo\u0308, Sweden', ['Sj\u00f6'])).toBe('Sj\u00f6');
    expect(birthArea('Sjo\u0308, Sweden')).toBe('Sj\u00f6');
  });
  it('files a place outside the named areas under Other', () => {
    expect(birthArea('Nowhere, Sweden', ['Alpha'])).toBe('Other');
  });
});

describe('rankAreas', () => {
  it('lists the most common areas first, without Other', () => {
    const people = ['A', 'B', 'B', 'X', 'X', 'X', null].map((place) => ({ birth: { place } }));
    expect(rankAreas(people, ['A', 'B'], 8)).toEqual(['B', 'A']);
    expect(rankAreas(people, undefined, 1)).toEqual(['X']);
  });
});
