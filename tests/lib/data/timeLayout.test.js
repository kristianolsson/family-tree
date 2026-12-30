import { describe, expect, it } from 'vitest';
import { PX_PER_YEAR, SPACING, buildTimeline, pathToCenter, placeLabels, yearTicks } from '../../../src/lib/data/timeLayout.js';
import { cousins, modelFrom } from '../../fixtures/ancestryModel.js';

const timeline = (spec = cousins, root = 'ME', depth = 10) => buildTimeline(modelFrom(spec), root, depth);
const byId = (t) => Object.fromEntries(t.nodes.map((n) => [n.id, n]));

describe('buildTimeline', () => {
  it('draws each person once, with a line from every child', () => {
    const t = timeline();
    expect(t.nodes).toHaveLength(9);
    expect(t.edges.filter((e) => e.parent === 'GF').map((e) => e.child).sort()).toEqual(['DF', 'MF']);
    expect(t.edges.filter((e) => e.repeat)).toHaveLength(2);
  });
  it('places people by birth year, oldest highest', () => {
    const n = byId(timeline());
    expect(n.ME.y - n.DAD.y).toBe(30 * PX_PER_YEAR);
    expect(n.TOP.y).toBeLessThan(n.GF.y);
  });
  it('marks people where lines merge', () => {
    const merging = timeline().nodes.filter((n) => n.merges).map((n) => n.id);
    expect(merging.sort()).toEqual(['GF', 'GM']);
  });
  it('puts the father left of the mother', () => {
    const n = byId(timeline());
    expect(n.DAD.x).toBeLessThan(n.MOM.x);
    expect(n.GF.x).toBeLessThan(n.GM.x);
  });
  it('estimates a missing year between the child and the parents', () => {
    const mf = byId(timeline()).MF;
    expect(mf.estimated).toBe(true);
    expect(mf.year).toBeGreaterThan(1903);
    expect(mf.year).toBeLessThan(1962);
  });
  it('steps 30 years a generation when nobody nearby has a year', () => {
    const n = byId(timeline({ A: ['M', 1900, null, 'B'], B: ['M', null, null, 'C'], C: ['M'] }, 'A'));
    expect([n.B.year, n.C.year]).toEqual([1870, 1840]);
  });
  it('works without any years at all', () => {
    const t = timeline({ A: ['M', null, null, 'B', 'C'], B: ['M'], C: ['F'] }, 'A');
    const n = byId(t);
    expect(t.hasYears).toBe(false);
    expect(n.B.y).toBeLessThan(n.A.y);
  });
  it("shows everyone for depth 'all'", () => {
    const t = timeline(cousins, 'ME', 'all');
    expect(t.nodes).toHaveLength(9);
    expect(t.nodes.every((n) => n.more === 0)).toBe(true);
  });
  it('marks where a line continues past the shown depth', () => {
    const n = byId(timeline(cousins, 'ME', 3));
    expect(n.GF.more).toBe(1);
    expect(n.GM.more).toBe(0);
  });
  it('never overlaps two dots, even in a full pedigree', () => {
    const spec = {};
    for (let i = 1; i < 512; i++) {
      const gen = Math.floor(Math.log2(i));
      spec[`P${i}`] = [i % 2 ? 'F' : 'M', 2000 - gen * 28 - (i % 7), null, i < 256 ? `P${2 * i}` : null, i < 256 ? `P${2 * i + 1}` : null];
    }
    const { nodes } = timeline(spec, 'P1');
    expect(nodes).toHaveLength(511);
    for (const a of nodes) {
      for (const b of nodes) {
        if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(SPACING * 0.45);
      }
    }
  });
});

describe('pathToCenter', () => {
  it('follows every line down to the centered person', () => {
    expect([...pathToCenter(timeline().edges, 'GF')].sort()).toEqual(['DAD', 'DF', 'GF', 'ME', 'MF', 'MOM']);
    expect([...pathToCenter(timeline().edges, 'DM')].sort()).toEqual(['DAD', 'DM', 'ME']);
  });
});

describe('placeLabels', () => {
  const node = (id, x, y, gen = 1) => ({ id, x, y, gen, more: 0, name: 'Anna Berg' });
  it('uses the left side when the right is taken, then above', () => {
    const labels = placeLabels([node('a', 0, 0), node('b', 30, 0), node('c', -30, 0)], 1);
    expect(labels.get('a').side).toBe('above');
    expect(labels.get('b').side).toBe('right');
    expect(labels.get('c').side).toBe('left');
  });
  it('goes above or below when both sides are taken', () => {
    const nodes = [node('a', 0, 0), node('l', -12, 0, 5), node('r', 12, 0, 5)];
    expect(placeLabels(nodes, 1).get('a').side).toBe('above');
    expect(placeLabels([...nodes, node('t', 0, -14, 5)], 1).get('a').side).toBe('below');
  });
  it('names people where lines merge before nearer generations', () => {
    const nodes = [node('near', 0, 0, 1), { ...node('merge', 0, 8, 6), merges: true }];
    expect(placeLabels(nodes, 1).get('merge').side).toBe('right');
  });
  it('always names a prioritised person, even among dots', () => {
    const crowd = [-12, 12].flatMap((x) => [-14, 0, 14].map((y) => node(`${x},${y}`, x, y, 5)));
    const nodes = [node('a', 0, 0), node('t', 0, -14, 5), node('b', 0, 14, 5), ...crowd];
    expect(placeLabels(nodes, 1).get('a').side).toBeNull();
    expect(placeLabels(nodes, 1, new Set(['a'])).get('a').side).toBe('above');
  });
  it('keeps names inside the limits', () => {
    const labels = placeLabels([node('a', 0, 0)], 1, new Set(), { left: -10, right: 10 });
    expect(labels.get('a').side).toBeNull();
  });
  it('shows the largest +N where badges compete', () => {
    const nodes = [{ ...node('a', 0, 0), more: 2 }, { ...node('b', 14, 0), more: 9 }];
    const labels = placeLabels(nodes, 1);
    expect([labels.get('a').badge, labels.get('b').badge]).toEqual([false, true]);
  });
  it('gives prioritised people their label first', () => {
    const nodes = [node('a', 0, 0), node('b', 0, 8, 5)];
    expect(placeLabels(nodes, 1).get('b').side).not.toBe('right');
    expect(placeLabels(nodes, 1, new Set(['b'])).get('b').side).toBe('right');
  });
});

describe('yearTicks', () => {
  it('picks a round step with enough room between lines', () => {
    expect(yearTicks(1801, 1899, 60)).toEqual([1820, 1840, 1860, 1880]);
    expect(yearTicks(1700, 1900, 20)).toEqual([1700, 1750, 1800, 1850, 1900]);
  });
});
