<script>
  import ChartCanvas from './ChartCanvas.svelte';
  import ChartHeader from './ChartHeader.svelte';
  import ChartLegend from './ChartLegend.svelte';
  import ChartTooltip from './ChartTooltip.svelte';
  import { CENTER_RADIUS, FAN_SWEEP, buildFan, polar, slicePath } from '$lib/data/fanLayout.js';
  import { OTHER_AREA, birthArea, rankAreas } from '$lib/data/birthArea.js';
  import { AREA_COLORS, OTHER_COLOR, SIDE_COLORS, UNKNOWN_COLOR, textColorOn } from '$lib/data/chartColors.js';
  import { primaryName } from '$lib/data/formatDate.js';
  import { fitName, lifeYears } from '$lib/data/personLabel.js';

  let { model, centerId, depth, selectedId = null, areas, onSelectPerson, onCenterPerson, onDeselect } = $props();

  const TAB_HALF_WIDTH = 26;
  const TAB_GAP = 6;
  const TAB_HEIGHT = 20;
  const MAX_TAB_GROWTH = 1.8;
  const MIN_TEXT_PX = 6;
  const COLOR_OPTIONS = [
    { id: 'area', label: 'Birthplace' },
    { id: 'side', label: "Father's / mother's side" }
  ];
  const NOT_RECORDED = 'Not recorded';

  let colorBy = $state('area');
  let hover = $state.raw(null);
  let highlighted = $state(null);
  let pinned = $state(null);

  let fan = $derived(buildFan(model, centerId, depth));
  let center = $derived(model.peopleById.get(centerId));

  // Ranked over the whole dataset, so an area keeps its color whoever is centered.
  let areaColors = $derived(
    new Map(rankAreas([...model.peopleById.values()], areas, AREA_COLORS.length).map((a, i) => [a, AREA_COLORS[i]]))
  );

  function groupOf(cell) {
    if (colorBy === 'side') return cell.index < 2 ** (cell.gen - 1) ? "Father's side" : "Mother's side";
    const area = birthArea(model.peopleById.get(cell.id).birth?.place, areas);
    if (!area) return NOT_RECORDED;
    return areaColors.has(area) ? area : OTHER_AREA;
  }
  function colorOf(group) {
    if (colorBy === 'side') return SIDE_COLORS[group === "Father's side" ? 0 : 1];
    if (group === NOT_RECORDED) return UNKNOWN_COLOR;
    return areaColors.get(group) ?? OTHER_COLOR;
  }

  let cells = $derived(
    fan.cells.map((cell) => {
      const group = groupOf(cell);
      const fill = colorOf(group);
      const arc = ((cell.a1 - cell.a0) * Math.PI * cell.r1) / 180;
      return {
        ...cell,
        group,
        fill,
        ink: textColorOn(fill),
        path: slicePath(cell.a0, cell.a1, cell.r0, cell.r1),
        edge: Math.min(1, arc / 8),
        repeatEdge: Math.min(2.5, arc / 5),
        label: labelFor(cell)
      };
    })
  );

  let legend = $derived.by(() => {
    const ids = new Map();
    for (const cell of cells) {
      if (!ids.has(cell.group)) ids.set(cell.group, new Set());
      ids.get(cell.group).add(cell.id);
    }
    const items = (keys) =>
      keys.filter((key) => ids.has(key)).map((key) => ({ key, label: key, color: colorOf(key), count: ids.get(key).size }));
    if (colorBy === 'side') return items(["Father's side", "Mother's side"]);
    // Most common first; the catch-all groups stay last whatever their size.
    return [
      ...items([...areaColors.keys()]).sort((a, b) => b.count - a.count),
      ...items([OTHER_AREA, NOT_RECORDED])
    ];
  });
  let notes = $derived(
    [
      cells.some((c) => c.places > 1) && { mark: 'repeat', text: 'Fills several places' },
      fan.gaps.length && { mark: 'gap', text: 'Parent not known' },
      fan.tabs.length && { mark: 'more', sample: '+N', text: 'More generations' }
    ].filter(Boolean)
  );

  let activeGroup = $derived(highlighted ?? pinned);
  let bounds = $derived.by(() => {
    const r = fan.radius + TAB_GAP + TAB_HEIGHT * 1.4;
    return { x: -r, y: -r, width: 2 * r, height: r * (1 + Math.sin(((FAN_SWEEP / 2 - 90) * Math.PI) / 180)) + 24 };
  });

  // Inner rings write along the ring on several lines, outer ones along the
  // radius. Both flip where the text would otherwise be upside down.
  function labelFor(cell) {
    const person = model.peopleById.get(cell.id);
    const mid = (cell.a0 + cell.a1) / 2;
    const ringWidth = cell.r1 - cell.r0;
    const r = (cell.r0 + cell.r1) / 2;
    const arc = ((cell.a1 - cell.a0) * Math.PI * r) / 180;
    const { x, y } = polar(mid, r);
    const along = cell.gen <= 3;
    const size = along ? 11 : Math.min(10.5, arc * 0.72);
    // The innermost ring curves too sharply to use its whole length.
    const room = along ? Math.min(arc, cell.gen === 1 ? 90 : 150) - 10 : ringWidth - 6;
    const max = Math.floor(room / (size * 0.53));
    const years = lifeYears(person);
    const lines = [fitName(person, max)];
    if (years && years.length <= max && (along || arc > 26)) lines.push(years);
    const rotate = along ? (Math.abs(mid) > 90 ? mid + 180 : mid) : mid < 0 ? mid + 90 : mid - 90;
    return { x, y, rotate, size, lines };
  }

  // Tabs grow when the fan is drawn small (phones), so +N stays readable.
  function tabShape(tab, k) {
    const grow = Math.min(MAX_TAB_GROWTH, Math.max(1, 0.8 / k));
    const mid = (tab.a0 + tab.a1) / 2;
    const r0 = fan.radius + TAB_GAP;
    const r1 = r0 + TAB_HEIGHT * grow;
    const half = Math.min((tab.a1 - tab.a0) / 2 - 0.4, ((TAB_HALF_WIDTH * grow) / r1) * (180 / Math.PI));
    const at = polar(mid, (r0 + r1) / 2);
    return { path: slicePath(mid - half, mid + half, r0, r1), ...at, size: 12 * grow, rotate: Math.abs(mid) > 90 ? mid + 180 : mid };
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function personHover(e, cell) {
    const person = model.peopleById.get(cell.id);
    hover = {
      id: cell.id,
      ...point(e),
      title: primaryName(person),
      lines: [lifeYears(person), person.birth?.place, cell.places > 1 && `Fills ${cell.places} places in this fan`]
    };
  }
  function gapHover(e, gap) {
    hover = {
      ...point(e),
      title: gap.parent === 'father' ? 'Father not known' : 'Mother not known',
      lines: [`Parent of ${primaryName(model.peopleById.get(gap.childId))}`]
    };
  }
  function tabHover(e, tab) {
    hover = {
      ...point(e),
      title: `Up to ${plural(tab.more, 'more generation')}`,
      lines: [
        `${plural(tab.people, 'ancestor')} beyond this edge`,
        `Click to center on ${primaryName(model.peopleById.get(tab.targetId))}`
      ]
    };
  }
  // Keyboard focus has no pointer position: use the mark itself.
  function point(e) {
    if (e.type !== 'focus') return { x: e.clientX, y: e.clientY };
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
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

<div class="fan-view">
  {#if fan.cells.length === 0}
    <p class="empty">No known ancestors for {primaryName(center)}.</p>
  {:else}
    <ChartHeader ancestry={fan.ancestry} {colorBy} colorOptions={COLOR_OPTIONS} onColorBy={(id) => ((colorBy = id), (pinned = null))} />
    <div class="chart-body">
      <ChartCanvas {bounds} {onDeselect} fitKey={`${centerId}-${depth}`} label={`Ancestor fan of ${primaryName(center)}`}>
        {#snippet children(view)}
          {#each fan.rings as ring (ring.gen)}
            <path class="ring" d={slicePath(-FAN_SWEEP / 2, FAN_SWEEP / 2, ring.r0, ring.r1)} />
            {#each [-1, 1] as side (side)}
              {@const at = polar(side * (FAN_SWEEP / 2), (ring.r0 + ring.r1) / 2)}
              <text class="ring-number" x={at.x} y={at.y + 14}>{ring.gen}</text>
            {/each}
          {/each}

          {#each fan.gaps as gap (gap.key)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <path
              class="gap"
              d={slicePath(gap.a0, gap.a1, gap.r0, gap.r1)}
              stroke-width={Math.min(1, (gap.a1 - gap.a0) * 1.2)}
              onpointermove={(e) => gapHover(e, gap)}
              onpointerleave={clearHover}
            />
          {/each}

          {#each cells as cell (cell.key)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <g
              class="cell"
              class:dimmed={activeGroup && cell.group !== activeGroup}
              data-person={cell.id}
              role="button"
              tabindex="0"
              aria-label={`${primaryName(model.peopleById.get(cell.id))} ${lifeYears(model.peopleById.get(cell.id))}`.trim()}
              onclick={() => onSelectPerson(cell.id)}
              onkeydown={onEnter(() => onSelectPerson(cell.id))}
              onpointermove={(e) => personHover(e, cell)}
              onpointerleave={clearHover}
              onfocus={(e) => e.currentTarget.matches(':focus-visible') && personHover(e, cell)}
              onblur={clearHover}
            >
              <path d={cell.path} fill={cell.fill} stroke-width={cell.edge} />
              {#if cell.label.size * view.k >= MIN_TEXT_PX}
                <text
                  transform={`translate(${cell.label.x} ${cell.label.y}) rotate(${cell.label.rotate})`}
                  font-size={cell.label.size}
                  fill={cell.ink}
                >
                  {#each cell.label.lines as line, i (i)}
                    <tspan x="0" y={(i - (cell.label.lines.length - 1) / 2) * cell.label.size * 1.2}>{line}</tspan>
                  {/each}
                </text>
              {/if}
            </g>
          {/each}

          <!-- Outlines go on top so neighbouring slices don't cover them. -->
          {#each cells as cell (cell.key)}
            {#if cell.id === selectedId || cell.id === hover?.id}
              <path class="outline selected" d={cell.path} />
            {:else if cell.places > 1}
              <path class="outline repeat" d={cell.path} stroke-width={cell.repeatEdge} />
            {/if}
          {/each}

          {#each fan.tabs as tab (tab.key)}
            {@const shape = tabShape(tab, view.k)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <g
              class="tab"
              role="button"
              tabindex="0"
              aria-label={`Up to ${plural(tab.more, 'more generation')}: center on ${primaryName(model.peopleById.get(tab.targetId))}`}
              onclick={() => centerOn(tab.targetId)}
              onkeydown={onEnter(() => centerOn(tab.targetId))}
              onpointermove={(e) => tabHover(e, tab)}
              onpointerleave={clearHover}
              onfocus={(e) => e.currentTarget.matches(':focus-visible') && tabHover(e, tab)}
              onblur={clearHover}
            >
              <path d={shape.path} />
              <text font-size={shape.size} transform={`translate(${shape.x} ${shape.y}) rotate(${shape.rotate})`}>+{tab.more}</text>
            </g>
          {/each}

          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <g
            class="center"
            class:selected={selectedId === centerId}
            role="button"
            tabindex="0"
            aria-label={primaryName(center)}
            onclick={() => onSelectPerson(centerId)}
            onkeydown={onEnter(() => onSelectPerson(centerId))}
          >
            <circle r={CENTER_RADIUS - 3} />
            <text y="-3">{fitName(center, 14)}</text>
            <text class="years" y="12">{lifeYears(center)}</text>
          </g>
        {/snippet}
      </ChartCanvas>
      <ChartLegend
        title={colorBy === 'side' ? 'Side of the family' : 'Birthplace'}
        items={legend}
        {notes}
        {pinned}
        onHighlight={(key) => (highlighted = key)}
        onPin={(key) => (pinned = key)}
      />
    </div>
    {#if hover}
      <ChartTooltip x={hover.x} y={hover.y} title={hover.title} lines={hover.lines} />
    {/if}
  {/if}
</div>

<style>
  .fan-view {
    --repeat: #8a5a00;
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
  .ring {
    fill: rgba(58, 50, 38, 0.035);
    stroke: var(--rule);
    stroke-width: 0.5;
  }
  .ring-number {
    fill: var(--ink-dim);
    font-size: 11px;
    text-anchor: middle;
  }
  .gap {
    fill: transparent;
    stroke: var(--ink-dim);
    stroke-dasharray: 3 3;
    stroke-opacity: 0.55;
  }
  .cell,
  .tab,
  .center {
    cursor: pointer;
    outline: none;
  }
  .cell path {
    stroke: var(--bg);
  }
  .cell,
  .outline {
    transition: opacity 0.15s;
  }
  .cell.dimmed {
    opacity: 0.18;
  }
  .cell text,
  .tab text,
  .center text {
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
  }
  .outline {
    fill: none;
    pointer-events: none;
  }
  .outline.repeat {
    stroke: var(--repeat);
  }
  .outline.selected {
    stroke: var(--accent-dim);
    stroke-width: 3;
  }
  .cell:focus-visible path,
  .tab:focus-visible path {
    stroke: var(--accent-dim);
    stroke-width: 3;
  }
  .tab path {
    fill: var(--ink);
  }
  .tab:hover path {
    fill: var(--accent-dim);
  }
  .tab text {
    fill: var(--surface);
    font-weight: 600;
  }
  .center circle {
    fill: var(--surface);
    stroke: var(--ink-dim);
    stroke-width: 1.5;
  }
  .center.selected circle,
  .center:focus-visible circle {
    stroke: var(--accent-dim);
    stroke-width: 3;
  }
  .center text {
    fill: var(--ink);
    font-size: 11px;
    font-weight: 600;
  }
  .center .years {
    fill: var(--ink-dim);
    font-weight: 400;
  }
</style>
