<script>
  import MapView from './MapView.svelte';
  import { fitName } from '$lib/data/personLabel.js';
  import { collectAncestors, buildHeatData } from '$lib/data/ancestorMap.js';

  let { model, personId, places, onSelectPerson } = $props();

  // 'ancestors' = the selected person's ancestry; 'everyone' = every person in the tree.
  let scope = $state('ancestors');
  let ids = $derived(scope === 'everyone' ? [...model.peopleById.keys()] : collectAncestors(model, personId));
  let heat = $derived(buildHeatData(model, ids, places));
  let whose = $derived(scope === 'everyone' ? 'people' : `ancestors of ${fitName(model.peopleById.get(personId), Infinity)}`);
  let noun = $derived(scope === 'everyone' ? 'people' : 'ancestors');
</script>

<section class="birthplace-map" aria-label="Birthplace map">
  <header class="map-header">
    <h2>Where {whose} were born</h2>
    <div class="map-scope" role="group" aria-label="Who to show">
      <button type="button" aria-pressed={scope === 'ancestors'} onclick={() => (scope = 'ancestors')}>
        Ancestors
      </button>
      <button type="button" aria-pressed={scope === 'everyone'} onclick={() => (scope = 'everyone')}>
        Everyone
      </button>
    </div>
    <span class="map-note">{heat.placed} of {heat.total} {noun} placed</span>
  </header>
  <div class="map-body">
    {#if heat.total === 0}
      <p class="map-empty">No known ancestors for this person.</p>
    {:else if heat.placed === 0}
      <p class="map-empty">No birthplaces with coordinates yet — run <code>npm run geocode</code>.</p>
    {:else}
      <!-- MapView builds its layers once on mount, so remount it when who it shows changes. -->
      {#key `${scope}-${personId}`}
        <MapView groups={heat.groups} {noun} {onSelectPerson} />
      {/key}
    {/if}
  </div>
</section>

<style>
  .birthplace-map {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    color: var(--ink);
  }
  .map-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 1rem;
    padding: 0.5rem 1rem;
  }
  h2 {
    margin: 0;
    font-size: 0.95rem;
  }
  .map-scope {
    display: flex;
    border: 1px solid var(--rule);
    border-radius: 999px;
    overflow: hidden;
  }
  .map-scope button {
    padding: 0.25rem 0.75rem;
    border: 0;
    background: var(--surface);
    color: var(--ink-dim);
    font: inherit;
    font-size: 0.85rem;
    cursor: pointer;
  }
  .map-scope button + button {
    border-left: 1px solid var(--rule);
  }
  .map-scope button:hover {
    background: var(--bg);
    color: var(--ink);
  }
  .map-scope button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--surface);
  }
  .map-note {
    flex: 1;
    font-size: 0.85rem;
    color: var(--ink-dim);
  }
  .map-body {
    position: relative;
    /* Keeps Leaflet's high z-indexes below the page's own controls. */
    isolation: isolate;
    flex: 1;
    min-height: 0;
  }
  .map-empty {
    padding: 1rem;
    color: var(--ink-dim);
  }
</style>
