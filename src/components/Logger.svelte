<script lang="ts">
  // Registro de un entrenamiento: el que esta en curso (live) o uno ya guardado (editar).
  import { ArrowDown, ArrowUp, Calculator, Plus, Repeat, Trash2, Info } from "@lucide/svelte";
  import EntryCard from "./EntryCard.svelte";
  import ExercisePicker from "./ExercisePicker.svelte";
  import PlateCalc from "./PlateCalc.svelte";
  import Sheet from "./Sheet.svelte";
  import { app } from "../lib/store.svelte";
  import { fw, newEntry, unit } from "../lib/actions.svelte";
  import { clock, compact } from "../lib/format";
  import { bests, summary } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import type { Workout } from "../lib/types";

  let { workout, live }: { workout: Workout; live: boolean } = $props();

  // Records anteriores a este entrenamiento, para marcar PRs al completar sets.
  const prior = $derived(bests(app.data.workouts.filter((w) => w.id !== workout.id), app.data.settings.formula, workout.start));
  const sum = $derived(summary(workout));

  let now = $state(Date.now());
  $effect(() => {
    if (!live) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  let adding = $state(false);
  let menu = $state<number | null>(null);
  let swapping = $state<number | null>(null);
  let plates = $state<number | null | undefined>(undefined);

  function add(ids: string[]) {
    for (const id of ids) workout.entries.push(newEntry(id));
    adding = false;
  }

  function moveEntry(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= workout.entries.length) return;
    const [e] = workout.entries.splice(i, 1);
    workout.entries.splice(j, 0, e);
    menu = null;
  }

  function swap(i: number, id: string) {
    const old = workout.entries[i];
    const fresh = newEntry(id, old.target, old.sets.length);
    // Se mantienen los sets ya hechos solo si son del mismo ejercicio: al cambiar, empiezan vacios.
    workout.entries[i] = fresh;
    swapping = null;
  }

  const menuEntry = $derived(menu == null ? null : workout.entries[menu]);
  const menuEx = $derived(menuEntry ? app.exercise(menuEntry.exerciseId) : null);
</script>

<div class="stats-row">
  <div>
    <span class="label">Duration</span>
    <b class="num">{live ? clock((now - workout.start) / 1000) : clock(((workout.end ?? workout.start) - workout.start) / 1000)}</b>
  </div>
  <div>
    <span class="label">Volume</span>
    <b class="num">{compact(+fw(sum.volume) || 0)} <small>{unit()}</small></b>
  </div>
  <div>
    <span class="label">Sets</span>
    <b class="num">{sum.sets}</b>
  </div>
</div>

<div class="entries">
  {#each workout.entries as entry, i (entry.id)}
    <EntryCard {entry} {workout} {live} best={prior.get(entry.exerciseId)} onmenu={() => (menu = i)} />
  {:else}
    <div class="empty card">
      <h3>No exercises yet</h3>
      <p>Add the first one. The app remembers what you lifted last time and suggests the next load.</p>
    </div>
  {/each}
</div>

<button class="btn block lg addex" onclick={() => (adding = true)}><Plus size={18} /> Add exercises</button>

{#if adding}
  <ExercisePicker
    similarTo={workout.entries.length ? app.exercise(workout.entries.at(-1)!.exerciseId) : undefined}
    onpick={add}
    onclose={() => (adding = false)}
  />
{/if}

{#if menu != null && menuEntry && menuEx}
  <Sheet title={menuEx.name} onclose={() => (menu = null)}>
    <div class="card list menu">
      <button
        class="tap"
        onclick={() => {
          swapping = menu;
          menu = null;
        }}><Repeat size={18} /> <span class="grow">Replace exercise</span><span class="faint">Variants first</span></button
      >
      <button
        class="tap"
        onclick={() => {
          plates = menuEntry.sets.find((x) => !x.done)?.weight ?? menuEntry.sets.at(-1)?.weight ?? null;
          menu = null;
        }}><Calculator size={18} /> <span class="grow">Plate calculator</span></button
      >
      <button
        class="tap"
        onclick={() => {
          const id = menuEx.id;
          menu = null;
          nav.push({ name: "exercise", id });
        }}><Info size={18} /> <span class="grow">History and charts</span></button
      >
      <button class="tap" disabled={menu === 0} onclick={() => moveEntry(menu!, -1)}><ArrowUp size={18} /> <span class="grow">Move up</span></button>
      <button class="tap" disabled={menu === workout.entries.length - 1} onclick={() => moveEntry(menu!, 1)}
        ><ArrowDown size={18} /> <span class="grow">Move down</span></button
      >
      <button
        class="tap danger"
        onclick={() => {
          workout.entries.splice(menu!, 1);
          menu = null;
        }}><Trash2 size={18} /> <span class="grow">Remove from workout</span></button
      >
    </div>
  </Sheet>
{/if}

{#if swapping != null}
  <ExercisePicker
    title="Replace exercise"
    single
    similarTo={app.exercise(workout.entries[swapping].exerciseId)}
    onpick={(ids) => swap(swapping!, ids[0])}
    onclose={() => (swapping = null)}
  />
{/if}

{#if plates !== undefined}
  <PlateCalc kg={plates} onclose={() => (plates = undefined)} />
{/if}

<style>
  .stats-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 14px;
  }
  .stats-row > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .label {
    font-size: 12px;
    color: var(--text-3);
  }
  .stats-row b {
    font-size: 18px;
    font-weight: 650;
  }
  .stats-row small {
    font-size: 12px;
    color: var(--text-2);
    font-weight: 500;
  }
  .entries {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .addex {
    margin-top: 14px;
    color: var(--accent);
  }
  .menu .tap {
    gap: 14px;
    font-weight: 540;
  }
  .menu .tap:disabled {
    opacity: 0.4;
  }
  .menu .danger {
    color: var(--danger);
  }
</style>
