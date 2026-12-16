<script lang="ts">
  // Editar un entrenamiento del historial: volumen y sets arriba, cada ejercicio con su grilla,
  // y agregar, reemplazar, mover o sacar ejercicios.
  import { ArrowDown, ArrowUp, Calculator, Plus, Repeat, Trash2, Info } from "@lucide/svelte";
  import EntryCard from "./EntryCard.svelte";
  import ExercisePicker from "./ExercisePicker.svelte";
  import PlateCalc from "./PlateCalc.svelte";
  import Sheet from "./Sheet.svelte";
  import { app } from "../lib/store.svelte";
  import { isCardio } from "../lib/library";
  import { fw, newEntry, unit } from "../lib/actions.svelte";
  import { compact, dec1 } from "../lib/format";
  import { summary } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import type { Workout } from "../lib/types";

  let { workout }: { workout: Workout } = $props();

  const sum = $derived(summary(workout));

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

  const menuEntry = $derived(menu == null ? null : workout.entries[menu]);
  const menuEx = $derived(menuEntry ? app.exercise(menuEntry.exerciseId) : null);
</script>

<div class="stats-row">
  <div>
    <span class="label">Volume</span>
    <b class="num">{compact(+fw(sum.volume) || 0)} <small>{unit()}</small></b>
  </div>
  <div>
    <span class="label">Sets</span>
    <b class="num">{sum.sets}</b>
  </div>
  {#if sum.minutes}
    <div>
      <span class="label">Cardio</span>
      <b class="num">{dec1(sum.minutes)} <small>min</small></b>
    </div>
  {/if}
</div>

<div class="entries">
  {#each workout.entries as entry, i (entry.id)}
    <EntryCard {entry} onmenu={() => (menu = i)} />
  {:else}
    <div class="empty card">
      <h3>No exercises</h3>
      <p>Add the exercises of this session.</p>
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
      {#if !isCardio(menuEx)}
        <button
          class="tap"
          onclick={() => {
            plates = Math.max(0, ...menuEntry.sets.map((s) => s.weight ?? 0)) || null;
            menu = null;
          }}><Calculator size={18} /> <span class="grow">Plate calculator</span></button
        >
      {/if}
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
    onpick={(ids) => {
      // Al cambiar de ejercicio los sets se conservan: suele ser la misma sesion anotada con otro
      // nombre. Entre fuerza y cardio no sirven (reps y peso contra minutos): arranca con los de
      // la ultima vez.
      const entry = workout.entries[swapping!];
      if (isCardio(app.exercise(ids[0])) !== isCardio(app.exercise(entry.exerciseId))) entry.sets = newEntry(ids[0]).sets;
      entry.exerciseId = ids[0];
      swapping = null;
    }}
    onclose={() => (swapping = null)}
  />
{/if}

{#if plates !== undefined}
  <PlateCalc kg={plates} onclose={() => (plates = undefined)} />
{/if}

<style>
  .stats-row {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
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
</style>
