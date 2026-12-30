import { buildFamilyTreeModel } from '../../src/lib/data/adapter.js';

// spec: { id: [sex, year, place, fatherId, motherId] } -- parents optional.
export function modelFrom(spec) {
  const people = Object.entries(spec).map(([id, [sex, year, place]]) => ({
    id,
    names: [{ value: `${id} Test`, type: 'birth', source_id: null }],
    sex: sex ?? null,
    birth: { date: null, year: year ? String(year) : null, place: place ?? null, source_id: null },
    death: null
  }));
  const families = Object.entries(spec)
    .filter(([, [, , , a, b]]) => a || b)
    .map(([id, [, , , a, b]], i) => ({ id: `F${i}`, partners: [a ?? null, b ?? null], children: [id] }));
  return buildFamilyTreeModel({ people, families, sources: [] });
}

// ME's parents DAD and MOM; DAD's father and MOM's father are brothers, so
// their parents GF/GM are reached by two lines. GF's line goes on to TOP.
export const cousins = {
  ME: ['F', 1990, 'Alpha, Sweden', 'DAD', 'MOM'],
  DAD: ['M', 1960, 'Alpha, Sweden', 'DF', 'DM'],
  MOM: ['F', 1962, 'Beta, Sweden', 'MF', null],
  DF: ['M', 1930, 'Alpha, Sweden', 'GF', 'GM'],
  DM: ['F', 1932, null],
  MF: ['M', null, 'Beta, Sweden', 'GF', 'GM'],
  GF: ['M', 1900, 'Alpha, Sweden', 'TOP', null],
  GM: ['F', 1903, 'Beta, Sweden'],
  TOP: ['M', 1870, 'Alpha, Sweden']
};
