import { describe, expect, it } from 'vitest';
import { FAN_SWEEP, buildFan, slicePath } from '../../../src/lib/data/fanLayout.js';
import { cousins, modelFrom } from '../../fixtures/ancestryModel.js';

const fan = (depth, spec = cousins, root = 'ME') => buildFan(modelFrom(spec), root, depth);

describe('buildFan', () => {
  it('puts father left and mother right, splitting the sweep in half', () => {
    const cells = fan(2).cells;
    const dad = cells.find((c) => c.id === 'DAD');
    const mom = cells.find((c) => c.id === 'MOM');
    expect([dad.a0, dad.a1]).toEqual([-FAN_SWEEP / 2, 0]);
    expect([mom.a0, mom.a1]).toEqual([0, FAN_SWEEP / 2]);
    expect(mom.r0).toBe(dad.r0);
  });
  it('leaves the centered person out of the slices', () => {
    expect(fan(2).cells.some((c) => c.id === 'ME')).toBe(false);
  });
  it('marks a missing parent as a gap, but only inside the shown depth', () => {
    const gaps = fan(2).gaps.map((g) => g.childId);
    expect(gaps).toEqual(['MOM']);
  });
  it('adds a tab with the further generations for a line that continues', () => {
    const tabs = fan(2).tabs;
    expect(tabs.map((t) => [t.targetId, t.more, t.people])).toEqual([
      ['DF', 2, 3],
      ['MF', 2, 3]
    ]);
  });
  it('adds no tab when nothing is hidden', () => {
    expect(fan(4).tabs).toEqual([]);
  });
  it('groups tabs by generation-5 branch when the fan is deeper than that', () => {
    // A chain of 5 single parents, then a full split above.
    const spec = {};
    for (let i = 0; i < 5; i++) spec[`C${i}`] = ['M', null, null, `C${i + 1}`];
    spec.C5 = ['M', null, null, 'L', 'R'];
    spec.L = ['M', null, null, 'L1'];
    spec.R = ['F', null, null, 'R1'];
    spec.L1 = ['M', null, null, 'L2'];
    spec.R1 = ['M'];
    spec.L2 = ['M'];
    const tabs = fan(6, spec, 'C0').tabs;
    expect(tabs).toHaveLength(1);
    expect(tabs[0]).toMatchObject({ targetId: 'C5', more: 2, people: 3 });
  });
});

describe('slicePath', () => {
  it('draws a closed ring segment', () => {
    expect(slicePath(0, 90, 10, 20)).toMatch(/^M.*A.*L.*A.*Z$/);
  });
});
