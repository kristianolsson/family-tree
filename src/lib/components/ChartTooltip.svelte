<script>
  // `x`/`y` are viewport pixels; the box flips to stay on screen.
  let { x, y, title, lines = [] } = $props();

  let boxWidth = $state(0);
  let boxHeight = $state(0);
  let left = $derived(x + 14 + boxWidth > window.innerWidth ? Math.max(4, x - 14 - boxWidth) : x + 14);
  let top = $derived(y + 14 + boxHeight > window.innerHeight ? Math.max(4, y - 14 - boxHeight) : y + 14);
</script>

<div
  class="chart-tooltip"
  role="tooltip"
  style:left={`${left}px`}
  style:top={`${top}px`}
  bind:offsetWidth={boxWidth}
  bind:offsetHeight={boxHeight}
>
  <strong>{title}</strong>
  {#each lines.filter(Boolean) as line, i (i)}
    <span>{line}</span>
  {/each}
</div>

<style>
  .chart-tooltip {
    position: fixed;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    max-width: 260px;
    padding: 0.45rem 0.65rem;
    border: 1px solid var(--rule);
    border-radius: 6px;
    background: var(--surface);
    color: var(--ink);
    font-size: 0.8rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
    pointer-events: none;
  }
  span {
    color: var(--ink-dim);
  }
</style>
