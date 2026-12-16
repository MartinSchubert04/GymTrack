<script lang="ts">
  // Historial: el resumen (constancia, volumen por musculo, records) y los entrenamientos por
  // mes, con volumen, sets, minutos de cardio, records y cada ejercicio en una linea como en
  // una nota.
  import { Dumbbell, Trophy, Search } from "@lucide/svelte";
  import Overview from "../components/Overview.svelte";
  import { app } from "../lib/store.svelte";
  import { exUnit, fw, unit } from "../lib/actions.svelte";
  import { cardioLine, compact, dec1, monthYear, relDay, setsLine } from "../lib/format";
  import { cardioSets, prEvents, summary, working } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";

  let q = $state("");
  const prCount = $derived.by(() => {
    const m = new Map<string, number>();
    for (const p of prEvents(app.data.workouts, app.data.settings.formula)) m.set(p.workoutId, (m.get(p.workoutId) ?? 0) + 1);
    return m;
  });

  const filtered = $derived.by(() => {
    const w = q.trim().toLowerCase();
    if (!w) return app.data.workouts;
    return app.data.workouts.filter(
      (x) => x.name.toLowerCase().includes(w) || x.entries.some((e) => app.exercise(e.exerciseId).name.toLowerCase().includes(w)),
    );
  });

  const months = $derived.by(() => {
    const out: { label: string; items: typeof filtered }[] = [];
    for (const w of filtered) {
      const label = monthYear(w.start);
      if (out.at(-1)?.label !== label) out.push({ label, items: [] });
      out.at(-1)!.items.push(w);
    }
    return out;
  });
</script>

<div class="page">
  <div class="page-head">
    <h1 class="grow">History</h1>
    <span class="sub">{app.data.workouts.length} workouts</span>
  </div>

  {#if app.data.workouts.length && !q}
    <Overview />
    <div class="section-title">Workouts</div>
  {/if}

  {#if app.data.workouts.length}
    <label class="inbox search">
      <Search size={17} />
      <input placeholder="Search by workout or exercise" bind:value={q} />
    </label>
  {/if}

  {#each months as m}
    <div class="section-title"><span class="grow">{m.label}</span><span class="faint">{m.items.length}</span></div>
    <div class="stack">
      {#each m.items as w, i (w.id)}
        {@const s = summary(w)}
        {@const prs = prCount.get(w.id) ?? 0}
        <button class="wk card stagger" style="--i: {i}" onclick={() => nav.push({ name: "workout", id: w.id })}>
          <div class="row">
            <b class="grow ellipsis">{w.name}</b>
            <span class="faint small">{relDay(w.start)}</span>
          </div>
          <div class="meta row">
            {#if s.sets || !s.minutes}
              <span><Dumbbell size={13} /> {compact(+fw(s.volume))} {unit()}</span>
              <span>{s.sets} set{s.sets === 1 ? "" : "s"}</span>
            {/if}
            {#if s.minutes}<span>{dec1(s.minutes)} min</span>{/if}
            {#if prs}<span class="chip pr"><Trophy size={12} /> {prs}</span>{/if}
          </div>
          <ul>
            {#each w.entries.slice(0, 5) as e}
              {@const ws = working(e)}
              {@const cs = cardioSets(e)}
              <li>
                <span class="grow ellipsis">{app.exercise(e.exerciseId).name}</span>
                {#if ws.length}<span class="faint num sets">{setsLine(ws, exUnit(e.exerciseId))}</span>
                {:else if cs.length}<span class="faint num sets">{cardioLine(cs, exUnit(e.exerciseId))}</span>{/if}
              </li>
            {/each}
            {#if w.entries.length > 5}<li class="faint">+{w.entries.length - 5} more</li>{/if}
          </ul>
        </button>
      {/each}
    </div>
  {:else}
    <div class="empty">
      <Dumbbell size={30} />
      <h3>{q ? "Nothing found" : "No workouts yet"}</h3>
      <p>{q ? "Try another exercise name." : "Days you log on Home show up here."}</p>
    </div>
  {/each}
</div>

<style>
  .search {
    margin-bottom: 4px;
  }
  .wk {
    display: block;
    width: 100%;
    text-align: left;
    padding: 14px;
    transition: transform 0.15s;
  }
  .wk:active {
    transform: scale(0.99);
  }
  .wk b {
    font-size: 16px;
  }
  .small {
    font-size: 12.5px;
  }
  .meta {
    gap: 14px;
    margin-top: 6px;
    font-size: 12.5px;
    color: var(--text-2);
    flex-wrap: wrap;
  }
  .meta > span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  ul {
    list-style: none;
    margin: 10px 0 0;
    padding: 10px 0 0;
    border-top: 1px solid var(--line);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    font-size: 13.5px;
  }
  li {
    display: flex;
    gap: 10px;
  }
  .sets {
    flex: none;
    max-width: 60%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
