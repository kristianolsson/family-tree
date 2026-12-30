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
  it('leaves out the axis when nobody has a birth year', () => {
    const { container } = setup({ model: modelFrom({ A: ['M', null, null, 'B'], B: ['M'] }), centerId: 'A' });
    expect(container.querySelector('.axis')).toBeNull();
  });
  it('says so when there are no known ancestors', () => {
    setup({ centerId: 'TOP' });
    expect(screen.getByText(/no known ancestors for TOP Test/i)).toBeInTheDocument();
  });
});
