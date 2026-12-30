<script>
  let { ancestry, colorBy, colorOptions = [], onColorBy } = $props();

  const number = new Intl.NumberFormat('en-US');
  let hasMore = $derived(ancestry.shownGenerations < ancestry.totalGenerations);
</script>

<header class="chart-header">
  <p>
    {#if hasMore}
      Showing <strong>{ancestry.shownGenerations} of {ancestry.totalGenerations}</strong> generations
    {:else}
      Showing all <strong>{ancestry.totalGenerations}</strong> generations
    {/if}
    · {number.format(ancestry.shownAncestors)} of {number.format(ancestry.totalAncestors)} ancestors
  </p>
  {#if colorOptions.length}
    <div class="color-by" role="group" aria-label="Color by">
      {#each colorOptions as option (option.id)}
        <button type="button" aria-pressed={colorBy === option.id} onclick={() => onColorBy(option.id)}>
          {option.label}
        </button>
      {/each}
    </div>
  {/if}
</header>

<style>
  .chart-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 1rem;
    padding: 0.5rem 1rem;
    font-size: 0.85rem;
    color: var(--ink-dim);
  }
  p {
    margin: 0;
  }
  strong {
    color: var(--ink);
  }
  .color-by {
    display: flex;
    border: 1px solid var(--rule);
    border-radius: 999px;
    overflow: hidden;
  }
  .color-by button {
    padding: 0.2rem 0.7rem;
    border: 0;
    background: var(--surface);
    color: var(--ink-dim);
    font: inherit;
    cursor: pointer;
  }
  .color-by button:hover {
    color: var(--ink);
  }
  .color-by button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--surface);
  }
</style>
