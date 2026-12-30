import { render, screen, fireEvent } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import TimeView from '../../../src/lib/components/TimeView.svelte';
import { cousins, modelFrom } from '../../fixtures/ancestryModel.js';

function setup(props = {}) {
  const onSelectPerson = vi.fn();
  const onCenterPerson = vi.fn();
  const { container } = render(TimeView, {
    props: { model: modelFrom(cousins), centerId: 'ME', depth: 10, onSelectPerson, onCenterPerson, ...props }
  });
  return { container, onSelectPerson, onCenterPerson };
}

describe('TimeView', () => {
  it('draws each person once and selects on click', async () => {
    const { container, onSelectPerson } = setup();
    expect(container.querySelectorAll('.person')).toHaveLength(9);
    await fireEvent.click(screen.getByRole('button', { name: /^GF Test/ }));
    expect(onSelectPerson).toHaveBeenCalledWith('GF');
  });
  it('lights up both lines from a repeated ancestor to the center', () => {
    const { container } = setup({ selectedId: 'GF' });
    expect(container.querySelectorAll('.edge.lit')).toHaveLength(6);
    expect(container.querySelector('[data-person="DM"]').parentElement).toHaveClass('dimmed');
    expect(container.querySelector('[data-person="DF"]').parentElement).not.toHaveClass('dimmed');
  });
  it('shows an estimated birth year as a hollow dot', () => {
    const { container } = setup();
    expect(container.querySelector('[data-person="MF"] .dot')).toHaveClass('hollow');
    expect(container.querySelector('[data-person="DF"] .dot')).not.toHaveClass('hollow');
    expect(screen.getByText('Birth year estimated')).toBeInTheDocument();
  });
  it('centers on a person whose line continues', async () => {
    const { onCenterPerson } = setup({ depth: 3 });
    await fireEvent.click(screen.getByRole('button', { name: /1 more generation: center on GF/ }));
    expect(onCenterPerson).toHaveBeenCalledWith('GF');
  });
  it('names the grandparent lines and dims the others on hover', async () => {
    const { container } = setup();
    await fireEvent.mouseEnter(screen.getByRole('button', { name: /Father's mother: DM Test\s*1/ }));
    expect(container.querySelector('[data-person="MF"]').parentElement).toHaveClass('dimmed');
    expect(container.querySelector('[data-person="DM"]').parentElement).not.toHaveClass('dimmed');
  });
  it('counts ancestors shared by grandparent lines, without the parents', () => {
    setup();
    expect(screen.getByRole('button', { name: /^Shared by grandparents' lines\s*3$/ })).toBeInTheDocument();
  });
  it('rings everyone reached in more than one way and counts them', () => {
    const { container } = setup();
    const ringed = [...container.querySelectorAll('.person:has(.ring)')].map((g) => g.dataset.person);
    expect(ringed.sort()).toEqual(['GF', 'GM', 'TOP']);
    expect(screen.getByText('Reached in more than one way: 3')).toBeInTheDocument();
  });
  it('rings repeats inside a single grandparent line too', () => {
    // A and B are half-siblings: T is reached twice, both times through G.
    const spec = { R: ['F', 2000, null, 'P'], P: ['M', 1970, null, 'G'], G: ['M', 1940, null, 'A', 'B'], A: ['M', 1910, null, 'T'], B: ['F', 1912, null, 'T'], T: ['M', 1880] };
    const { container } = setup({ model: modelFrom(spec), centerId: 'R' });
    expect(container.querySelector('[data-person="T"] .ring')).not.toBeNull();
    expect(screen.queryByText(/Shared by grandparents' lines/)).not.toBeInTheDocument();
  });
  it('leaves out the axis when nobody has a birth year', () => {
    const { container } = setup({ model: modelFrom({ A: ['M', null, null, 'B'], B: ['M'] }), centerId: 'A' });
    expect(container.querySelector('.axis')).toBeNull();
  });
  it('deselects on empty space or Esc, but not on a person or after a drag', async () => {
    const onDeselect = vi.fn();
    const { container } = setup({ onDeselect });
    const svg = container.querySelector('.chart-canvas svg');
    await fireEvent.click(screen.getByRole('button', { name: /^DAD Test/ }));
    expect(onDeselect).not.toHaveBeenCalled();
    await fireEvent.click(svg);
    expect(onDeselect).toHaveBeenCalledTimes(1);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDeselect).toHaveBeenCalledTimes(2);
    const at = (type, clientX) => fireEvent(svg, new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY: 0 }));
    await at('pointerdown', 0);
    await at('pointermove', 40);
    await at('pointerup', 40);
    await fireEvent.click(svg);
    expect(onDeselect).toHaveBeenCalledTimes(2);
  });
  it('leaves Esc to an open dialog', async () => {
    const onDeselect = vi.fn();
    setup({ onDeselect });
    const dialog = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    await fireEvent.keyDown(window, { key: 'Escape' });
    dialog.remove();
    expect(onDeselect).not.toHaveBeenCalled();
  });
  it('says so when there are no known ancestors', () => {
    setup({ centerId: 'TOP' });
    expect(screen.getByText(/no known ancestors for TOP Test/i)).toBeInTheDocument();
  });
});
