<script lang="ts">
  // Resumen del historial (arriba de History): constancia, sets por musculo contra el rango
  // recomendado con ejercicios para lo que va atrasado, y records recientes. Antes estaba en
  // Home; Home quedo solo para la rutina.
  import { ChevronRight, Sparkles, Trophy } from "@lucide/svelte";
  import Heatmap from "./Heatmap.svelte";
  import { app } from "../lib/store.svelte";
  import { exUnit, fw } from "../lib/actions.svelte";
  import { relDay, weekStart } from "../lib/format";
  import { STRENGTH_MUSCLES } from "../lib/library";
  import { forMuscle, muscleSets, prEvents, setsByDay } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";

  const s = $derived(app.data.settings);
  const wks = $derived(app.data.workouts);
  const DAY = 86_400_000;
  const thisWeek = weekStart(Date.now());

  const heat = $derived(setsByDay(wks));

  // Volumen: semana en curso, o la anterior si esta todavia no tiene nada.
  // svelte-ignore state_referenced_locally
  let which = $state<"this" | "last">(app.data.workouts.some((w) => w.start >= thisWeek) ? "this" : "last");
  const vol = $derived(muscleSets(wks, (id) => app.exercise(id), which === "this" ? thisWeek : thisWeek - 7 * DAY));
  const maxVol = $derived(Math.max(s.volumeMax + 4, ...vol.values()));
  const used = $derived(new Set(wks.flatMap((w) => w.entries.map((e) => e.exerciseId))));

  /** Musculos debajo del minimo la semana pasada (ya cerrada), con 2 ejercicios para sumar. */
  const behind = $derived.by(() => {
    const last = muscleSets(wks, (id) => app.exercise(id), thisWeek - 7 * DAY);
    return STRENGTH_MUSCLES.filter((m) => m.id !== "forearms" && (last.get(m.id) ?? 0) < s.volumeMin)
      .map((m) => ({ m, sets: last.get(m.id) ?? 0, ex: forMuscle(m.id, app.data.exercises, used).slice(0, 2) }))
      .sort((a, b) => a.sets - b.sets)
      .slice(0, 3);
  });

  const prs = $derived(prEvents(wks, s.formula).slice(-5).reverse());
</script>

<div class="section-title">Consistency</div>
<div class="card pad"><Heatmap counts={heat} /></div>

<div class="section-title">
  <span class="grow">Weekly sets per muscle</span>
  <div class="seg-mini">
    <button class:on={which === "this"} onclick={() => (which = "this")}>This week</button>
    <button class:on={which === "last"} onclick={() => (which = "last")}>Last week</button>
  </div>
</div>
<div class="card pad vol">
  {#each STRENGTH_MUSCLES as m}
    {@const v = vol.get(m.id) ?? 0}
    <div class="vrow">
      <span class="vname">{m.label}</span>
      <div class="track">
        <div class="band" style="left: {(s.volumeMin / maxVol) * 100}%; width: {((s.volumeMax - s.volumeMin) / maxVol) * 100}%"></div>
        <div class="bar" class:low={v < s.volumeMin} style="width: {(v / maxVol) * 100}%"></div>
      </div>
      <span class="vval num">{+v.toFixed(1)}</span>
    </div>
  {/each}
  <div class="legend faint">
    <span class="band-key"></span> Target {s.volumeMin}–{s.volumeMax} sets · secondary muscles count half
  </div>
</div>

{#if behind.length}
  <div class="section-title"><Sparkles size={14} /> Below the weekly target</div>
  <div class="card list">
    {#each behind as b}
      <div class="behind">
        <div class="row">
          <b class="grow">{b.m.label}</b>
          <span class="chip warn num">{+b.sets.toFixed(1)} sets last week</span>
        </div>
        <div class="sugs">
          {#each b.ex as e}
            <button class="chip" onclick={() => nav.push({ name: "exercise", id: e.id })}>{e.name} <ChevronRight size={13} /></button>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}

{#if prs.length}
  <div class="section-title"><Trophy size={14} /> Recent records</div>
  <div class="card list">
    {#each prs as p}
      {@const pu = exUnit(p.exerciseId)}
      <button class="tap" onclick={() => nav.push({ name: "exercise", id: p.exerciseId })}>
        <div class="grow">
          <div class="pname">{app.exercise(p.exerciseId).name}</div>
          <div class="faint small">{relDay(p.start)}</div>
        </div>
        <span class="chip pr num">{p.weight ? `${fw(p.weight, pu)} ${pu} × ${p.reps}` : `${p.reps} reps`}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .seg-mini {
    display: inline-flex;
    padding: 2px;
    border-radius: 8px;
    background: var(--panel-2);
    border: 1px solid var(--line);
  }
  .seg-mini button {
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 560;
    color: var(--text-2);
    text-transform: none;
    letter-spacing: 0;
  }
  .seg-mini button.on {
    background: var(--panel);
    color: var(--text);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .vol {
    display: grid;
    gap: 9px;
  }
  .vrow {
    display: grid;
    grid-template-columns: 86px 1fr 34px;
    align-items: center;
    gap: 10px;
    font-size: 13px;
  }
  .vname {
    color: var(--text-2);
  }
  .track {
    position: relative;
    height: 12px;
    border-radius: 4px;
    background: var(--panel-2);
    overflow: hidden;
  }
  .band {
    position: absolute;
    top: 0;
    bottom: 0;
    background: color-mix(in srgb, var(--ok) 16%, transparent);
    border-left: 1px solid color-mix(in srgb, var(--ok) 45%, transparent);
    border-right: 1px solid color-mix(in srgb, var(--ok) 45%, transparent);
  }
  .bar {
    position: relative;
    height: 100%;
    border-radius: 0 4px 4px 0;
    background: var(--accent);
    transition: width 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .bar.low {
    background: color-mix(in srgb, var(--accent) 55%, var(--panel-2));
  }
  .vval {
    text-align: right;
    font-weight: 600;
  }
  .legend {
    font-size: 12px;
    margin-top: 4px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .band-key {
    display: inline-block;
    width: 14px;
    height: 10px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--ok) 25%, transparent);
    border: 1px solid color-mix(in srgb, var(--ok) 45%, transparent);
  }
  .behind {
    padding: 12px 14px;
  }
  .sugs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .pname {
    font-weight: 560;
  }
  .small {
    font-size: 12.5px;
    margin-top: 2px;
  }
</style>
