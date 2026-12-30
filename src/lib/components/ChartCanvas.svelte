<script>
  import { untrack } from 'svelte';

  // A pannable, zoomable SVG. `bounds` ({ x, y, width, height }) is what "fit"
  // shows; a new `fitKey` re-fits. `children` draws in chart coordinates,
  // `overlay` in screen pixels; both get the current { x, y, k, width, height }.
  // `onDeselect` is called for a click on empty space or Esc.
  // `insets` ({ left, right } in pixels) keeps room at the sides when fitting.
  let { bounds, fitKey, label, insets = { left: 0, right: 0 }, onDeselect, children, overlay } = $props();

  const DRAG_THRESHOLD_PX = 4;
  const MAX_SCALE = 16;
  // On narrow screens the buttons sit in a row along the bottom, kept clear of the chart.
  const NARROW_PX = 500;
  const BUTTON_ROW_PX = 48;

  let svg;
  let width = $state(0);
  let height = $state(0);
  let view = $state.raw({ x: 0, y: 0, k: 1 });
  let moved = false;
  let dragged = false;
  const pointers = new Map();

  function fitView() {
    if (!width || !height || !bounds.width || !bounds.height) return { x: 0, y: 0, k: 1 };
    const room = width < NARROW_PX ? Math.max(height - BUTTON_ROW_PX, 1) : height;
    const across = Math.max(width - insets.left - insets.right, 1);
    const k = Math.min(across / bounds.width, room / bounds.height, 1.6);
    return {
      k,
      x: insets.left + across / 2 - k * (bounds.x + bounds.width / 2),
      y: room / 2 - k * (bounds.y + bounds.height / 2)
    };
  }

  export function fit() {
    moved = false;
    view = fitView();
  }

  $effect(() => {
    fitKey;
    untrack(fit);
  });
  // Resizing (e.g. the details panel) re-fits only until the user has moved the chart.
  $effect(() => {
    width;
    height;
    bounds;
    if (!moved) untrack(fit);
  });

  function zoomAt(px, py, factor) {
    const min = fitView().k * 0.5;
    const k = Math.min(Math.max(view.k * factor, min), MAX_SCALE);
    const ratio = k / view.k;
    moved = true;
    view = { k, x: px - (px - view.x) * ratio, y: py - (py - view.y) * ratio };
  }

  function local(e) {
    const rect = svg.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onwheel(e) {
    e.preventDefault();
    const { x, y } = local(e);
    const pixels = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(x, y, Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.002)));
  }

  function onpointerdown(e) {
    if (e.button !== 0) return;
    if (pointers.size === 0) dragged = false;
    pointers.set(e.pointerId, local(e));
  }

  function onpointermove(e) {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const now = local(e);
    if (!dragged) {
      if (Math.hypot(now.x - last.x, now.y - last.y) < DRAG_THRESHOLD_PX) return;
      dragged = true;
    }
    // Captured only once it is a drag, so a plain click still reaches the mark.
    svg.setPointerCapture?.(e.pointerId);
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, now);
    moved = true;
    if (!other) {
      view = { ...view, x: view.x + now.x - last.x, y: view.y + now.y - last.y };
      return;
    }
    const before = Math.hypot(last.x - other.x, last.y - other.y);
    const after = Math.hypot(now.x - other.x, now.y - other.y);
    if (before > 0) zoomAt((now.x + other.x) / 2, (now.y + other.y) / 2, after / before);
  }

  function onpointerup(e) {
    pointers.delete(e.pointerId);
  }

  // The click that ends a drag must not select whatever is under the pointer.
  function onclickcapture(e) {
    if (!dragged) return;
    e.stopPropagation();
    dragged = false;
  }

  function onclick(e) {
    if (!e.target.closest('[role="button"]')) onDeselect?.();
  }

  // Seen on the way down, while a dialog that Esc is about to close is still there.
  function onkeydowncapture(e) {
    if (e.key !== 'Escape' || e.target.closest?.('input, select') || document.querySelector('[role="dialog"]')) return;
    onDeselect?.();
  }
</script>

<svelte:window {onkeydowncapture} />

<div class="chart-canvas" bind:clientWidth={width} bind:clientHeight={height}>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
  <svg
    bind:this={svg}
    {width}
    {height}
    role="group"
    aria-label={label}
    {onwheel}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
    onlostpointercapture={onpointerup}
    onpointerleave={onpointerup}
    {onclickcapture}
    {onclick}
  >
    <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
      {@render children({ ...view, width, height })}
    </g>
    {@render overlay?.({ ...view, width, height })}
  </svg>
  <div class="zoom-buttons" class:row={width < NARROW_PX}>
    <button type="button" aria-label="Zoom in" onclick={() => zoomAt(width / 2, height / 2, 1.5)}>+</button>
    <button type="button" aria-label="Zoom out" onclick={() => zoomAt(width / 2, height / 2, 1 / 1.5)}>−</button>
    <button type="button" class="fit" onclick={fit}>Fit</button>
  </div>
</div>

<style>
  .chart-canvas {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  svg {
    display: block;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  svg:active {
    cursor: grabbing;
  }
  .zoom-buttons {
    position: absolute;
    right: 0.75rem;
    bottom: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .zoom-buttons.row {
    flex-direction: row;
  }
  .zoom-buttons button {
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: 4px;
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 1.1rem;
    line-height: 1;
    cursor: pointer;
  }
  .zoom-buttons .fit {
    font-size: 0.75rem;
  }
  .zoom-buttons button:hover {
    background: var(--bg);
  }
</style>
