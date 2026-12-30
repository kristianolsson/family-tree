export const VIEWS = [
  { id: 'tree', label: 'Tree' },
  { id: 'fan', label: 'Fan' },
  { id: 'time', label: 'Time' },
  { id: 'map', label: 'Map' }
];

export function parseView(value) {
  return VIEWS.some((v) => v.id === value) ? value : 'tree';
}

// The tree is the default, so it adds nothing to the URL.
export function viewQuery(view) {
  return view === 'tree' ? '' : `?view=${view}`;
}
