import { render, screen, fireEvent } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { buildFamilyTreeModel } from '../../../src/lib/data/adapter.js';

vi.mock('../../../src/lib/components/MapView.svelte', async () => ({
  default: (await import('../../fixtures/StubMapView.svelte')).default
}));

import BirthplaceMap from '../../../src/lib/components/BirthplaceMap.svelte';

const person = (id, place) => ({
  id,
  names: [{ value: id, type: 'birth', source_id: null }],
  birth: { date: null, year: null, place, source_id: null }
});
const model = buildFamilyTreeModel({
  people: [person('A', 'X'), person('B', 'X'), person('C', null)],
  families: [{ id: 'F1', partners: ['A', 'B'], children: ['C'] }],
  sources: []
});
const places = { X: { lat: 1, lng: 2, status: 'auto' } };

describe('BirthplaceMap', () => {
  it('shows how many ancestors were placed', () => {
    render(BirthplaceMap, { props: { model, personId: 'C', places } });
    expect(screen.getByText(/2 of 2 ancestors placed/)).toBeInTheDocument();
  });
  it('names the person whose ancestors are shown', async () => {
    render(BirthplaceMap, { props: { model, personId: 'C', places } });
    expect(screen.getByRole('heading', { name: 'Where ancestors of C were born' })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Everyone' }));
    expect(screen.getByRole('heading', { name: 'Where people were born' })).toBeInTheDocument();
  });
  it('shows the new person when someone else is centered', async () => {
    const { rerender } = render(BirthplaceMap, { props: { model, personId: 'C', places } });
    await rerender({ personId: 'A' });
    expect(screen.queryByTestId('stub-map')).not.toBeInTheDocument();
    expect(screen.getByText(/no known ancestors/i)).toBeInTheDocument();
  });
  it('shows a hint instead of the map when no ancestor has coordinates', () => {
    render(BirthplaceMap, { props: { model, personId: 'C', places: {} } });
    expect(screen.getByText(/npm run geocode/)).toBeInTheDocument();
    expect(screen.queryByTestId('stub-map')).not.toBeInTheDocument();
  });
  it('passes person selection from the map through to onSelectPerson', async () => {
    const onSelectPerson = vi.fn();
    render(BirthplaceMap, { props: { model, personId: 'C', places, onSelectPerson } });
    await fireEvent.click(screen.getByTestId('stub-select'));
    expect(onSelectPerson).toHaveBeenCalledWith('A');
  });
  it('says so when the person has no known ancestors', () => {
    render(BirthplaceMap, { props: { model, personId: 'A', places } });
    expect(screen.getByText(/no known ancestors/i)).toBeInTheDocument();
  });
});
