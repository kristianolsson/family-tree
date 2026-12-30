<script>
  import ChartCanvas from './ChartCanvas.svelte';
  import ChartHeader from './ChartHeader.svelte';
  import ChartLegend from './ChartLegend.svelte';
  import ChartTooltip from './ChartTooltip.svelte';
  import { parentsOf } from '$lib/data/ancestry.js';
  import { LINE_COLORS, SEVERAL_COLOR } from '$lib/data/chartColors.js';
  import { primaryName } from '$lib/data/formatDate.js';
  import { fitName, lifeYears } from '$lib/data/personLabel.js';
  import {
    LABEL_SIZE,
    PX_PER_YEAR,
    buildTimeline,
    dotRadius,
    pathToCenter,
    placeLabels,
    yearTicks
  } from '$lib/data/timeLayout.js';

  let { model, centerId, depth, selectedId = null, onSelectPerson, onCenterPerson, onDeselect } = $props();

  const LINE_NAMES = ["Father's father", "Father's mother", "Mother's father", "Mother's mother"];
  const SHARED = 'shared';
  // The centered person and their parents, who sit below the grandparent lines.
  const ROOT = 'root';
  const MAX_NAME = 22;
  const MAX_STRETCH = 6;
  const AXIS_WIDTH = 40;

  let hover = $state.raw(null);
  let highlighted = $state(null);
  let pinned = $state(null);

  let bodyWidth = $state(0);
  let bodyHeight = $state(0);
  let timeline = $derived(buildTimeline(model, centerId, depth));
  // A wide family is stretched along the time axis to use the height it has;
  // in steps, so small size changes don't move anything.
  let stretch = $derived.by(() => {
    const { width, height } = timeline.bounds;
    if (!bodyWidth || !bodyHeight || !height) return 1;
    const ideal = (width * bodyHeight) / bodyWidth / height;
    return Math.min(MAX_STRETCH, Math.max(1, Math.floor(ideal * 4) / 4));
  });
  let yearHeight = $derived(PX_PER_YEAR * stretch);
  // Room for the year axis on the left and names at both ends.
  let insets = $derived(bodyWidth < 500 ? { left: AXIS_WIDTH + 8, right: 24 } : { left: AXIS_WIDTH + 125, right: 120 });
  let center = $derived(model.peopleById.get(centerId));
  let nodes = $derived(
    timeline.nodes.map((n) => {
      const group = n.gen < 2 ? ROOT : n.lines.size === 1 ? [...n.lines][0] : SHARED;
      const person = model.peopleById.get(n.id);
      return { ...n, y: n.y * stretch, group, color: colorOf(group), person, name: fitName(person, MAX_NAME) };
    })
  );
  let nodeById = $derived(new Map(nodes.map((n) => [n.id, n])));
  let litPath = $derived(
    selectedId && selectedId !== centerId && nodeById.has(selectedId) ? pathToCenter(timeline.edges, selectedId) : null
  );
  let activeGroup = $derived(highlighted ?? pinned);

  function colorOf(group) {
    return LINE_COLORS[group] ?? SEVERAL_COLOR;
  }

  let legend = $derived.by(() => {
    const { father, mother } = parentsOf(model, centerId);
    const grandparents = [father, mother].flatMap((p) => {
      const parents = p ? parentsOf(model, p) : {};
      return [parents.father, parents.mother];
    });
    return [0, 1, 2, 3, SHARED]
      .map((key) => ({
        key,
        color: colorOf(key),
        label: key === SHARED ? "Shared by grandparents' lines" : `${LINE_NAMES[key]}: ${nameOf(grandparents[key])}`,
        count: nodes.filter((n) => n.group === key).length
      }))
      .filter((item) => item.count > 0);
  });
  let repeats = $derived(nodes.filter((n) => n.places > 1).length);
  let notes = $derived(
    [
      repeats && { mark: 'ring', text: `Reached in more than one way: ${repeats}` },
      timeline.hasYears && nodes.some((n) => n.estimated) && { mark: 'hollow', text: 'Birth year estimated' },
      nodes.some((n) => n.more) && { mark: 'more', sample: '+N', text: 'More generations' }
    ].filter(Boolean)
  );

  function nameOf(id) {
    return id ? fitName(model.peopleById.get(id), 18) : 'not known';
  }

  let bounds = $derived.by(() => {
    const { x, y, width, height } = timeline.bounds;
    const margin = 0.06 * height * stretch;
    return { x, y: y * stretch - margin - 20, width: Math.max(width, 1), height: height * stretch + 2 * margin + 40 };
  });

  // Labels are laid out for a rounded scale, so they don't flicker while zooming.
  const roundScale = (k) => 1.12 ** Math.round(Math.log(k) / Math.log(1.12));
  let labelScale = $state(1);
  let labels = $derived.by(() => {
    const { x, width } = timeline.bounds;
    const limits = { left: x * labelScale - insets.left + AXIS_WIDTH, right: (x + width) * labelScale + insets.right };
    return placeLabels(nodes, labelScale, litPath ?? new Set([centerId]), limits);
  });

  // Only years the family covers, plus one line below the youngest.
  function ticksFor(view) {
    const years = nodes.map((n) => n.year);
    const from = Math.max(-view.y / view.k / yearHeight, Math.min(...years) - 20);
    const to = Math.min((view.height - view.y) / view.k / yearHeight, Math.max(...years) + 20);
    return yearTicks(from, to, 20 * yearHeight * view.k);
  }

  function trackScale(k) {
    const next = roundScale(k);
    if (next !== labelScale) queueMicrotask(() => (labelScale = next));
    return '';
  }

  // Mirrors the spots placeLabels() checked.
  function labelSpot({ side, badge }, r) {
    const half = LABEL_SIZE / 2;
    if (side === 'right') return { x: r + 4, y: 0, 'text-anchor': 'start' };
    if (side === 'left') return { x: -r - 4, y: 0, 'text-anchor': 'end' };
    const y = side === 'above' ? -r - 3 - (badge ? 17 : 0) - half : r + 3 + half;
    return { x: 0, y, 'text-anchor': 'middle' };
  }

  function edgePath({ child, parent }) {
    const a = nodeById.get(child);
    const b = nodeById.get(parent);
    const mid = (a.y + b.y) / 2;
    return `M${a.x},${a.y} C${a.x},${mid} ${b.x},${mid} ${b.x},${b.y}`;
  }

  const isDim = (id, group) => (litPath ? !litPath.has(id) : activeGroup != null && group !== activeGroup);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function point(e) {
    if (e.type !== 'focus') return { x: e.clientX, y: e.clientY };
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: rect.right, y: rect.bottom };
  }
  function personHover(e, n) {
    hover = {
      id: n.id,
      ...point(e),
      title: primaryName(n.person),
      lines: [
        lifeYears(n.person),
        n.person.birth?.place,
        n.estimated && (timeline.hasYears ? `Birth year not recorded, placed near ${n.year}` : 'Birth year not recorded'),
        n.places > 1 && `Reached in ${n.places} ways`,
        n.more > 0 && `Up to ${plural(n.more, 'more generation')} further back`
      ]
    };
  }
  function moreHover(e, n) {
    hover = {
      ...point(e),
      title: `Up to ${plural(n.more, 'more generation')}`,
      lines: [`Click to center on ${primaryName(n.person)}`]
    };
  }
  const clearHover = () => (hover = null);
  function onEnter(action) {
    return (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      action();
    };
  }
  function centerOn(id) {
    hover = null;
    onCenterPerson(id);
  }
</script>

<div class="time-view">
  {#if nodes.length === 1}
    <p class="empty">No known ancestors for {primaryName(center)}.</p>
  {:else}
    <ChartHeader ancestry={timeline.ancestry} />
    <ChartLegend
      title="Grandparents' lines"
      items={legend}
      {notes}
      {pinned}
      placement="bar"
      onHighlight={(key) => (highlighted = key)}
      onPin={(key) => (pinned = key)}
    />
    <div class="chart-body" bind:clientWidth={bodyWidth} bind:clientHeight={bodyHeight}>
      <ChartCanvas {bounds} {onDeselect} {insets} fitKey={`${centerId}-${depth}`} label={`Ancestors of ${primaryName(center)} by birth year`}>
        {#snippet children(view)}
          {@const r = dotRadius(view.k)}
          {trackScale(view.k)}
          {#each timeline.edges as edge (`${edge.child}-${edge.parent}`)}
            {@const parent = nodeById.get(edge.parent)}
            <path
              class="edge"
              class:repeat={edge.repeat}
              class:lit={litPath?.has(edge.child) && litPath.has(edge.parent)}
              class:dimmed={isDim(edge.parent, parent.group) || (litPath && !litPath.has(edge.child))}
              d={edgePath(edge)}
              stroke={parent.color}
            />
          {/each}
          {#each nodes as n (n.id)}
            {@const label = labels.get(n.id)}
            <g transform={`translate(${n.x} ${n.y}) scale(${1 / view.k})`} class:dimmed={isDim(n.id, n.group)}>
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <g
                class="person"
                class:selected={n.id === selectedId}
                class:center={n.id === centerId}
                data-person={n.id}
                role="button"
                tabindex="0"
                aria-label={`${primaryName(n.person)} ${lifeYears(n.person)}`.trim()}
                onclick={() => onSelectPerson(n.id)}
                onkeydown={onEnter(() => onSelectPerson(n.id))}
                onpointermove={(e) => personHover(e, n)}
                onpointerleave={clearHover}
                onfocus={(e) => e.currentTarget.matches(':focus-visible') && personHover(e, n)}
                onblur={clearHover}
              >
                <circle class="hit" r="11" />
                {#if n.places > 1}
                  <circle class="ring" r={r * 1.45} stroke-width={r * 0.27} />
                {/if}
                <circle
                  class="dot"
                  class:hollow={n.estimated}
                  r={n.id === centerId ? r + 2 : r}
                  fill={n.estimated ? 'var(--bg)' : n.color}
                  stroke={n.estimated ? n.color : 'var(--bg)'}
                />
                {#if label?.side}
                  <text
                    {...labelSpot(label, r)}
                    font-size={LABEL_SIZE}>{n.name}</text
                  >
                {/if}
              </g>
              {#if n.more > 0}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <g
                  class="more"
                  role="button"
                  tabindex="0"
                  aria-label={`Up to ${plural(n.more, 'more generation')}: center on ${primaryName(n.person)}`}
                  onclick={() => centerOn(n.id)}
                  onkeydown={onEnter(() => centerOn(n.id))}
                  onpointermove={(e) => moreHover(e, n)}
                  onpointerleave={clearHover}
                  onfocus={(e) => e.currentTarget.matches(':focus-visible') && moreHover(e, n)}
                  onblur={clearHover}
                >
                  {#if label?.badge}
                    <rect x="-12" y={-r - 16} width="24" height="14" rx="3" />
                    <text y={-r - 9}>+{n.more}</text>
                  {:else}
                    <path d={`M-4,${-r - 2} L0,${-r - 8} L4,${-r - 2} Z`} />
                  {/if}
                </g>
              {/if}
            </g>
          {/each}
        {/snippet}
        {#snippet overlay(view)}
          {#if timeline.hasYears}
            <g class="axis" aria-hidden="true">
              {#each ticksFor(view) as year (year)}
                {@const at = view.y + year * yearHeight * view.k}
                <line x1={AXIS_WIDTH + 4} x2={view.width} y1={at} y2={at} />
                <text x="8" y={at}>{year}</text>
              {/each}
            </g>
          {/if}
        {/snippet}
      </ChartCanvas>
    </div>
    {#if hover}
      <ChartTooltip x={hover.x} y={hover.y} title={hover.title} lines={hover.lines} />
    {/if}
  {/if}
</div>

<style>
  .time-view {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .chart-body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .empty {
    padding: 1rem;
    color: var(--ink-dim);
  }
  .edge {
    fill: none;
    stroke-width: 1.5;
    stroke-opacity: 0.55;
    vector-effect: non-scaling-stroke;
    pointer-events: none;
  }
  .edge.repeat {
    stroke-dasharray: 5 3;
  }
  .edge.lit {
    stroke-width: 3;
    stroke-opacity: 1;
  }
  .dimmed {
    opacity: 0.15;
  }
  .person,
  .more {
    cursor: pointer;
    outline: none;
  }
  .hit {
    fill: transparent;
  }
  .ring {
    fill: none;
    stroke: #8a5a00;
  }
  .dot {
    stroke-width: 1.5;
  }
  .dot.hollow {
    stroke-width: 2;
  }
  .person:hover .dot,
  .person:focus-visible .dot,
  .person.selected .dot {
    stroke: var(--accent-dim);
    stroke-width: 2.5;
  }
  text {
    dominant-baseline: central;
  }
  .person text {
    fill: var(--ink);
    paint-order: stroke;
    stroke: var(--bg);
    stroke-width: 3;
    stroke-linejoin: round;
    pointer-events: none;
  }
  .person.selected text,
  .person.center text {
    font-weight: 600;
  }
  .more rect,
  .more path {
    fill: var(--ink);
  }
  .more:hover rect,
  .more:hover path,
  .more:focus-visible rect,
  .more:focus-visible path {
    stroke: var(--accent-dim);
    stroke-width: 2;
  }
  .more text {
    fill: var(--surface);
    font-size: 10px;
    font-weight: 600;
    text-anchor: middle;
    pointer-events: none;
  }
  .axis {
    pointer-events: none;
  }
  .axis line {
    stroke: var(--ink);
    stroke-opacity: 0.1;
  }
  .axis text {
    fill: var(--ink-dim);
    font-size: 11px;
    paint-order: stroke;
    stroke: var(--bg);
    stroke-width: 4;
  }
</style>
