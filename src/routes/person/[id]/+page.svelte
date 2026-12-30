<script>
  import { goto } from '$app/navigation';
  import { base } from '$app/paths';
  import { page } from '$app/state';
  import TreeView from '$lib/components/TreeView.svelte';
  import FanView from '$lib/components/FanView.svelte';
  import TimeView from '$lib/components/TimeView.svelte';
  import ViewSwitch from '$lib/components/ViewSwitch.svelte';
  import PersonPanel from '$lib/components/PersonPanel.svelte';
  import SearchBox from '$lib/components/SearchBox.svelte';
  import DepthPicker from '$lib/components/DepthPicker.svelte';
  import { buildSearchIndex } from '$lib/data/search.js';
  import { primaryName } from '$lib/data/formatDate.js';
  import { parseView, viewQuery } from '$lib/data/views.js';
  import * as userConfig from '$lib/config.js';
  import {
    DEFAULT_PROGENY_DEPTH,
    DEFAULT_ANCESTRY_DEPTH,
    DEFAULT_COLLAPSE_REPEATS,
    DEPTH_OPTIONS,
    DEFAULT_CHART_DEPTH,
    CHART_DEPTH_OPTIONS
  } from '$lib/config-template.js';

  let { data } = $props();

  let searchIndex = $derived(buildSearchIndex(data.model.peopleById));
  let view = $derived(parseView(page.url.searchParams.get('view')));
  // In the charts a click only selects; it lasts until someone else is centered.
  let selection = $state(null);
  let selectedId = $derived(
    view !== 'tree' && selection?.centerId === data.personId ? selection.id : data.personId
  );
  let person = $derived(data.model.peopleById.get(selectedId));
  let centered = $derived(data.model.peopleById.get(data.personId));
  let chartDepth = $state(userConfig.DEFAULT_CHART_DEPTH ?? DEFAULT_CHART_DEPTH);
  let progenyDepth = $state(userConfig.DEFAULT_PROGENY_DEPTH ?? DEFAULT_PROGENY_DEPTH);
  let ancestryDepth = $state(userConfig.DEFAULT_ANCESTRY_DEPTH ?? DEFAULT_ANCESTRY_DEPTH);
  let collapseRepeats = $state(userConfig.DEFAULT_COLLAPSE_REPEATS ?? DEFAULT_COLLAPSE_REPEATS);
  let panelOpen = $state(true);

  function selectPerson(id) {
    goto(personHref(id, view));
  }

  function personHref(id, forView) {
    return `${base}/person/${id}${viewQuery(forView)}`;
  }

  function deselect() {
    selection = null;
  }

  // In the charts, clicking the selected person again deselects them.
  function toggleSelected(id) {
    if (id === selectedId) deselect();
    else showDetails(id);
  }

  function showDetails(id) {
    selection = { centerId: data.personId, id };
    panelOpen = true;
  }

  function expandDepth(direction) {
    const current = direction === 'up' ? ancestryDepth : progenyDepth;
    const nextIndex = Math.min(DEPTH_OPTIONS.indexOf(current) + 1, DEPTH_OPTIONS.length - 1);
    const next = DEPTH_OPTIONS[nextIndex];
    if (direction === 'up') {
      ancestryDepth = next;
    } else {
      progenyDepth = next;
    }
  }
</script>

<svelte:head>
  <title>{centered ? `${primaryName(centered)} — Family Tree` : 'Family Tree'}</title>
</svelte:head>

<div class="layout">
  <div class="toolbar">
    <div class="toolbar-left">
      <a
        href={personHref(userConfig.DEFAULT_PERSON_ID, view)}
        class="app-icon"
        aria-label="Go to family tree home"
        onclick={deselect}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="4.4" r="2.4" />
          <circle cx="5" cy="18" r="2.4" />
          <circle cx="19" cy="18" r="2.4" />
          <path d="M12 6.8 V11 M5 11 H19 M5 11 V15.6 M19 11 V15.6" />
        </svg>
      </a>
      <SearchBox index={searchIndex} onSelect={selectPerson} />
    </div>
    <ViewSwitch {view} hrefFor={(v) => personHref(data.personId, v)} />
    <div class="depth-pickers">
      {#if view === 'tree'}
        <DepthPicker
          label="Up"
          options={DEPTH_OPTIONS}
          value={ancestryDepth}
          onChange={(v) => (ancestryDepth = v)}
        />
        <DepthPicker
          label="Down"
          options={DEPTH_OPTIONS}
          value={progenyDepth}
          onChange={(v) => (progenyDepth = v)}
        />
        <label class="repeats-toggle" title="Draw a repeated ancestor's branch only once">
          <input type="checkbox" bind:checked={collapseRepeats} />
          Collapse repeats
        </label>
      {:else if view !== 'map'}
        <DepthPicker
          label="Up"
          options={CHART_DEPTH_OPTIONS}
          value={chartDepth}
          onChange={(v) => (chartDepth = v)}
        />
      {/if}
    </div>
  </div>
  <div class="main">
    {#if view === 'fan'}
      <FanView
        model={data.model}
        centerId={data.personId}
        depth={chartDepth}
        {selectedId}
        areas={userConfig.BIRTH_AREAS}
        onSelectPerson={toggleSelected}
        onCenterPerson={selectPerson}
        onDeselect={deselect}
      />
    {:else if view === 'time'}
      <TimeView
        model={data.model}
        centerId={data.personId}
        depth={chartDepth}
        {selectedId}
        onSelectPerson={toggleSelected}
        onCenterPerson={selectPerson}
        onDeselect={deselect}
      />
    {:else if view === 'map'}
      <!-- Loaded on demand, so the map library stays out of the initial bundle. -->
      {#await import('$lib/components/BirthplaceMap.svelte')}
        <p class="loading">Loading map…</p>
      {:then { default: BirthplaceMap }}
        <BirthplaceMap
          model={data.model}
          personId={data.personId}
          places={data.places}
          onSelectPerson={showDetails}
        />
      {:catch}
        <p class="loading">The map could not be loaded. Check your connection and reload.</p>
      {/await}
    {:else}
      <TreeView
        data={data.model}
        centerId={data.personId}
        {progenyDepth}
        {ancestryDepth}
        {collapseRepeats}
        onSelectPerson={selectPerson}
        onExpandDepth={expandDepth}
      />
    {/if}

    <!-- Desktop: sidebar with a small floating corner toggle. -->
    {#if panelOpen}
      <div class="panel-wrap desktop-panel-wrap">
        <PersonPanel {person} model={data.model} onCenter={selectedId !== data.personId ? () => selectPerson(selectedId) : null} />
      </div>
    {/if}
    <button
      type="button"
      class="panel-toggle desktop-panel-toggle"
      aria-expanded={panelOpen}
      aria-label={panelOpen ? 'Collapse details panel' : 'Expand details panel'}
      onclick={() => (panelOpen = !panelOpen)}
    >
      {panelOpen ? '▸' : '◂'}
    </button>

    <!-- Narrow: docked to the bottom. Collapsed shows just a name/header bar;
         expanded shows the panel with the toggle sitting on its own name row. -->
    <div class="mobile-panel-wrap">
      {#if panelOpen}
        <div class="mobile-panel-content">
          <button
            type="button"
            class="panel-toggle mobile-inline-toggle"
            aria-expanded={panelOpen}
            aria-label="Collapse details panel"
            onclick={() => (panelOpen = false)}
          >
            ▾
          </button>
          <PersonPanel {person} model={data.model} onCenter={selectedId !== data.personId ? () => selectPerson(selectedId) : null} />
        </div>
      {:else}
        <button
          type="button"
          class="mobile-panel-header"
          aria-expanded={panelOpen}
          aria-label="Expand details panel"
          onclick={() => (panelOpen = true)}
        >
          <span class="mobile-panel-name">{person ? primaryName(person) : 'No selection'}</span>
          <span class="mobile-panel-arrow">▴</span>
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .layout {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }
  .depth-pickers {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem 1rem;
  }
  .repeats-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--ink-dim);
    cursor: pointer;
  }
  .repeats-toggle input {
    accent-color: var(--accent);
    cursor: pointer;
  }
  /* Equal side columns keep the view switch in the middle, so it stays put
     while the options on its right change with the view. */
  .toolbar {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 0.75rem 1rem;
    padding: 0.75rem 1rem;
    background: var(--surface);
    border-bottom: 1px solid var(--rule);
  }
  .toolbar-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }
  .app-icon {
    display: flex;
    flex-shrink: 0;
    color: var(--ink);
  }
  .app-icon:hover {
    color: var(--ink-dim);
  }
  .main {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .loading {
    flex: 1;
    margin: 0;
    padding: 1rem;
    color: var(--ink-dim);
  }
  .main :global(.tree-view) {
    flex: 1;
    min-width: 0;
  }
  .desktop-panel-wrap {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    background: var(--surface);
    border-left: 1px solid var(--rule);
  }
  /* flex + min-height:0 makes the panel's own height bounded by its
     container instead of just hugging its content, so overflow-y:auto
     actually scrolls the panel internally instead of growing past the
     container and scrolling the whole page. */
  .main :global(.person-panel) {
    width: 320px;
    max-width: 100%;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 1rem;
    color: var(--ink);
  }
  .panel-toggle {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--rule);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink-dim);
    font-size: 0.9rem;
    line-height: 1;
    cursor: pointer;
  }
  .panel-toggle:hover {
    background: var(--bg);
    color: var(--ink);
  }
  /* Floats in the corner so it never adds width to the layout. */
  .desktop-panel-toggle {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    z-index: 5;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  }
  .mobile-panel-wrap {
    display: none;
  }

  /* Below this width, stack the tree above the panel (docked to the bottom)
     so it doesn't crowd out the tree. Collapsed, only the header bar with
     the selected person's name shows; expanded, the full panel appears
     above it, both anchored to the same spot at the bottom. */
  @media (max-width: 1050px) {
    /* No room for equal columns: everything lines up from the left instead,
       which also keeps the switch in one place. */
    .toolbar {
      display: flex;
      flex-wrap: wrap;
    }
    .depth-pickers {
      justify-content: flex-start;
    }
  }
  @media (max-width: 720px) {
    .toolbar-left {
      width: 100%;
    }
    .main {
      flex-direction: column;
    }
    .desktop-panel-wrap,
    .desktop-panel-toggle {
      display: none;
    }
    .main :global(.person-panel) {
      width: 100%;
    }
    .mobile-panel-wrap {
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      max-height: 60vh;
      overflow: hidden;
      background: var(--surface);
      border-top: 1px solid var(--rule);
    }
    .mobile-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      width: 100%;
      padding: 0.6rem 1rem;
      border: none;
      background: none;
      color: var(--ink);
      font: inherit;
      font-weight: 600;
      text-align: left;
      cursor: pointer;
    }
    .mobile-panel-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .mobile-panel-content {
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
    }
    /* Sits right on the panel's own name row instead of a separate bar. */
    .mobile-inline-toggle {
      position: absolute;
      top: 1rem;
      right: 1rem;
      z-index: 2;
    }
    /* Leaves room so a long name doesn't run under the toggle. */
    .mobile-panel-content :global(.person-panel h2) {
      padding-right: 2.25rem;
    }
  }
</style>
