<script>
  import { VIEWS } from '$lib/data/views.js';

  let { view, hrefFor } = $props();
</script>

<nav class="view-switch" aria-label="View">
  {#each VIEWS as option (option.id)}
    <a href={hrefFor(option.id)} aria-current={view === option.id ? 'page' : undefined}>{option.label}</a>
  {/each}
</nav>

<style>
  .view-switch {
    display: flex;
    border: 1px solid var(--rule);
    border-radius: 4px;
    overflow: hidden;
  }
  a {
    padding: 0.25rem 0.7rem;
    background: var(--bg);
    color: var(--ink);
    text-decoration: none;
  }
  a + a {
    border-left: 1px solid var(--rule);
  }
  a:hover {
    background: var(--surface);
  }
  a[aria-current] {
    background: var(--ink);
    color: var(--surface);
  }
</style>
