import { describe, expect, it } from 'vitest';
import { birthYear, buildAncestry, parentsOf } from '../../../src/lib/data/ancestry.js';
import { cousins, modelFrom } from '../../fixtures/ancestryModel.js';

describe('parentsOf', () => {
  it('sorts parents by sex whatever order they are stored in', () => {
    const model = modelFrom({ C: ['M', 1, null, 'W', 'H'], W: ['F'], H: ['M'] });
    expect(parentsOf(model, 'C')).toEqual({ father: 'H', mother: 'W' });
  });
  it('puts a parent of unknown sex in the free slot', () => {
    const model = modelFrom({ C: ['M', 1, null, 'X', 'H'], X: [null], H: ['M'] });
    expect(parentsOf(model, 'C')).toEqual({ father: 'H', mother: 'X' });
  });
  it('keeps both parents when their recorded sex is the same', () => {
    const model = modelFrom({ C: ['M', 1, null, 'A', 'B'], A: ['F'], B: ['F'] });
    expect(parentsOf(model, 'C')).toEqual({ father: 'B', mother: 'A' });
  });
  it('handles missing parents and a parent id with no record', () => {
    const model = modelFrom({ C: ['M', 1, null, 'GONE', null] });
    expect(parentsOf(model, 'C')).toEqual({ father: null, mother: null });
  });
});

describe('birthYear', () => {
  it('reads the year from a date, a year or an approximate year', () => {
    expect(birthYear({ birth: { date: '1851-04-02' } })).toBe(1851);
    expect(birthYear({ birth: { year: '1851' } })).toBe(1851);
    expect(birthYear({ birth: { year: 'ca 1640' } })).toBe(1640);
    expect(birthYear({ birth: null })).toBeNull();
  });
});

describe('buildAncestry', () => {
  it('counts each person once and lists every place they fill', () => {
    const a = buildAncestry(modelFrom(cousins), 'ME', 10);
    expect(a.totalAncestors).toBe(8);
    expect(a.shownAncestors).toBe(8);
    expect(a.totalGenerations).toBe(4);
    expect(a.shownGenerations).toBe(4);
    expect(a.slots.filter((s) => s.id === 'GF').map((s) => [s.gen, s.index])).toEqual([[3, 0], [3, 4]]);
    expect(a.people.get('GF').places).toBe(2);
  });
  it('caps by depth but still reports the whole ancestry', () => {
    const a = buildAncestry(modelFrom(cousins), 'ME', 2);
    expect(a.shownAncestors).toBe(5);
    expect(a.shownGenerations).toBe(2);
    expect(a.totalGenerations).toBe(4);
    expect(a.heightOf('DF')).toBe(2);
    expect(a.heightOf('DM')).toBe(0);
  });
  it('records which grandparent lines a person is on', () => {
    const a = buildAncestry(modelFrom(cousins), 'ME', 10);
    expect([...a.people.get('DF').lines]).toEqual([0]);
    expect([...a.people.get('GF').lines].sort()).toEqual([0, 2]);
    expect([...a.people.get('DAD').lines].sort()).toEqual([0, 1]);
  });
  it('ends when the data loops back on itself', () => {
    const a = buildAncestry(modelFrom({ A: ['M', 1, null, 'B'], B: ['M', 1, null, 'A'] }), 'A', 10);
    expect(a.shownAncestors).toBe(1);
    expect(a.totalAncestors).toBe(1);
    expect(a.totalGenerations).toBe(1);
  });
});
