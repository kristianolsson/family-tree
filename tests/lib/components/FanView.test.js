import { render, screen, fireEvent } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import FanView from '../../../src/lib/components/FanView.svelte';
import { cousins, modelFrom } from '../../fixtures/ancestryModel.js';

function setup(props = {}) {
  const onSelectPerson = vi.fn();
  const onCenterPerson = vi.fn();
  const { container } = render(FanView, {
    props: { model: modelFrom(cousins), centerId: 'ME', depth: 10, onSelectPerson, onCenterPerson, ...props }
  });
  return { container, onSelectPerson, onCenterPerson };
}

describe('FanView', () => {
  it('selects a clicked person without centering on them', async () => {
    const { onSelectPerson, onCenterPerson } = setup();
    await fireEvent.click(screen.getByRole('button', { name: /^DAD Test/ }));
    expect(onSelectPerson).toHaveBeenCalledWith('DAD');
    expect(onCenterPerson).not.toHaveBeenCalled();
  });
  it('says how much of the ancestry is shown', () => {
    const { container } = setup({ depth: 3 });
    expect(container.querySelector('.chart-header').textContent).toMatch(/3 of 4\s+generations\s+· 7 of 8 ancestors/);
  });
  it('says so when everything is shown, and draws no tabs', () => {
    const { container } = setup();
    expect(container.querySelector('.chart-header').textContent).toMatch(/all 4\s+generations/);
    expect(container.querySelectorAll('.tab')).toHaveLength(0);
  });
  it('centers up the branch when a +N tab is clicked', async () => {
    const { onCenterPerson } = setup({ depth: 2 });
    await fireEvent.click(screen.getAllByRole('button', { name: /2 more generations/ })[0]);
    expect(onCenterPerson).toHaveBeenCalledWith('DF');
  });
  it('outlines a repeated ancestor in every place', () => {
    const { container } = setup();
    expect(container.querySelectorAll('.cell[data-person="GF"]')).toHaveLength(2);
    expect(container.querySelectorAll('.outline.repeat')).toHaveLength(6);
  });
  it('counts people, not places, in the legend and dims the rest on hover', async () => {
    const { container } = setup();
    const beta = screen.getByRole('button', { name: /^Beta\s*3$/ });
    await fireEvent.mouseEnter(beta);
    expect(container.querySelector('.cell[data-person="DAD"]')).toHaveClass('dimmed');
    expect(container.querySelector('.cell[data-person="MOM"]')).not.toHaveClass('dimmed');
  });
  it('lists the most common birthplaces first, with the catch-alls last', () => {
    const spec = { ...cousins, DM: ['F', 1932, 'Beta, Sweden'], GF: ['M', 1900, null, 'TOP', null] };
    const { container } = setup({ model: modelFrom(spec) });
    expect([...container.querySelectorAll('.chart-legend .name')].map((e) => e.textContent)).toEqual(['Beta', 'Alpha', 'Not recorded']);
  });
  it("switches to father's / mother's side colors", async () => {
    setup();
    await fireEvent.click(screen.getByRole('button', { name: /mother's side/i }));
    expect(screen.getByRole('button', { name: /^Mother's side\s*5$/ })).toBeInTheDocument();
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
