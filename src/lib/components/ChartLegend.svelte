<script>
  // `placement`: 'wedge' floats it in the open space under a fan, 'bar' puts it
  // in a row above the chart.
  // Hovering or focusing an entry highlights it; clicking keeps it highlighted.
  let { title, items, notes = [], pinned = null, placement = 'wedge', onHighlight, onPin } = $props();

  // Starts closed on narrow screens, where it would cover the chart.
  const startOpen = typeof window === 'undefined' || !window.matchMedia?.('(max-width: 720px)').matches;
</script>

<details class={`chart-legend ${placement}`} open={startOpen}>
  <summary>{title}</summary>
  <ul>
    {#each items as item (item.key)}
      <li>
        <button
          type="button"
          aria-pressed={pinned === item.key}
          onmouseenter={() => onHighlight(item.key)}
          onmouseleave={() => onHighlight(null)}
          onfocus={() => onHighlight(item.key)}
          onblur={() => onHighlight(null)}
          onclick={() => onPin(pinned === item.key ? null : item.key)}
        >
          <span class="swatch" style:background={item.color}></span>
          <span class="name">{item.label}</span>
          <span class="count">{item.count}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#each notes as note (note.text)}
    <p><span class={`mark ${note.mark}`} aria-hidden="true">{note.sample ?? ''}</span>{note.text}</p>
  {/each}
</details>

<style>
  .chart-legend {
    font-size: 0.8rem;
  }
  .chart-legend.bar {
    padding: 0 1rem 0.5rem;
  }
  .bar ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.6rem;
  }
  .bar button {
    width: auto;
  }
  .bar p {
    display: inline-flex;
    margin-right: 0.6rem;
  }
  .chart-legend.wedge {
    position: absolute;
    left: 0.75rem;
    bottom: 0.75rem;
    max-height: calc(100% - 1.5rem);
    overflow-y: auto;
    padding: 0.5rem 0.65rem;
    border: 1px solid var(--rule);
    border-radius: 6px;
    background: var(--surface);
  }
  .chart-legend.wedge[open] {
    left: 50%;
    width: 340px;
    transform: translateX(-50%);
  }
  .wedge ul {
    columns: 2;
  }
  .wedge p {
    display: inline-flex;
    margin-right: 0.4rem;
  }
  @media (max-width: 720px) {
    .chart-legend.wedge[open] {
      left: 0.75rem;
      width: calc(100% - 5rem);
      transform: none;
    }
  }
  summary {
    font-weight: 600;
    cursor: pointer;
  }
  ul {
    list-style: none;
    margin: 0.35rem 0 0;
    padding: 0;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    width: 100%;
    padding: 0.15rem 0.3rem;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button:hover,
  button[aria-pressed='true'] {
    background: var(--bg);
  }
  .swatch {
    flex-shrink: 0;
    width: 12px;
    height: 12px;
    border-radius: 3px;
  }
  .name {
    flex: 1;
  }
  .count {
    color: var(--ink-dim);
    font-variant-numeric: tabular-nums;
  }
  p {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin: 0.3rem 0 0;
    padding: 0 0.3rem;
    color: var(--ink-dim);
  }
  .mark {
    flex-shrink: 0;
    box-sizing: border-box;
    min-width: 12px;
    height: 12px;
    border-radius: 3px;
  }
  .mark.repeat {
    border: 2px solid var(--repeat, #8a5a00);
  }
  .mark.ring {
    border: 2px solid #8a5a00;
    border-radius: 50%;
  }
  .mark.gap {
    border: 1px dashed var(--ink-dim);
  }
  .mark.more {
    height: auto;
    padding: 0 0.25rem;
    background: var(--ink);
    color: var(--surface);
    font-size: 0.7rem;
  }
  .mark.hollow {
    border: 2px solid var(--ink-dim);
    border-radius: 50%;
  }
</style>
