<script lang="ts">
  // Editar una rutina: ejercicios con sets, rango de reps, RIR objetivo y descanso.
  import { ArrowLeft, Plus, Trash2, ArrowUp, ArrowDown, Play, Repeat } from "@lucide/svelte";
  import ExercisePicker from "../components/ExercisePicker.svelte";
  import { app, uid } from "../lib/store.svelte";
  import { startWorkout } from "../lib/actions.svelte";
  import { clock } from "../lib/format";
  import { nav } from "../lib/nav.svelte";
  import { ask, unlockAudio } from "../lib/ui.svelte";

  let { id }: { id: string } = $props();
  const r = $derived(app.data.routines.find((x) => x.id === id));
  const programs = $derived([...new Set(app.data.routines.map((x) => x.program).filter(Boolean))]);

  let adding = $state(false);
  let swapping = $state<number | null>(null);

  const RESTS = [45, 60, 75, 90, 120, 150, 180, 210, 240, 300];

  function add(ids: string[]) {
    if (!r) return;
    for (const exerciseId of ids)
      r.items.push({ id: uid(), exerciseId, sets: 3, repMin: 8, repMax: 12, rir: 1, rest: app.data.settings.restDefault });
    adding = false;
  }

  function move(i: number, d: -1 | 1) {
    if (!r) return;
    const j = i + d;
    if (j < 0 || j >= r.items.length) return;
    const [x] = r.items.splice(i, 1);
    r.items.splice(j, 0, x);
  }

  async function remove() {
    if (!r) return;
    if (!(await ask({ title: `Delete ${r.name}?`, body: "Past workouts made from it stay in your history.", confirm: "Delete", danger: true }))) return;
    app.data.routines = app.data.routines.filter((x) => x.id !== id);
    nav.back();
  }

  async function start() {
    if (!r) return;
    if (app.data.active && !(await ask({ title: "Replace current workout?", body: "There's a workout in progress.", confirm: "Replace", danger: true })))
      return;
    unlockAudio();
    startWorkout(r);
    nav.go("train");
  }

  const int = (v: string, min = 0) => Math.max(min, Math.round(+v || 0));
</script>

<div class="page">
  <div class="page-head">
    <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
    <h1 class="grow ellipsis">{r?.name ?? "Routine"}</h1>
    {#if r}<button class="btn sm primary" onclick={start}><Play size={15} /> Start</button>{/if}
  </div>

  {#if !r}
    <div class="empty"><h3>Routine not found</h3></div>
  {:else}
    <div class="grid2">
      <label class="field">Name <input bind:value={r.name} /></label>
      <label class="field">
        Program
        <input bind:value={r.program} list="programs" />
        <datalist id="programs">{#each programs as p}<option value={p}></option>{/each}</datalist>
      </label>
    </div>

    <div class="section-title"><span class="grow">Exercises</span><span class="faint">{r.items.length}</span></div>
    <div class="stack">
      {#each r.items as it, i (it.id)}
        <div class="item card">
          <div class="row">
            <b class="grow ellipsis">{app.exercise(it.exerciseId).name}</b>
            <button class="icon-btn" aria-label="Replace" onclick={() => (swapping = i)}><Repeat size={16} /></button>
            <button class="icon-btn" aria-label="Move up" disabled={i === 0} onclick={() => move(i, -1)}><ArrowUp size={16} /></button>
            <button class="icon-btn" aria-label="Move down" disabled={i === r.items.length - 1} onclick={() => move(i, 1)}
              ><ArrowDown size={16} /></button
            >
            <button class="icon-btn del" aria-label="Remove" onclick={() => r.items.splice(i, 1)}><Trash2 size={16} /></button>
          </div>
          <div class="params">
            <label class="field">
              Sets
              <input class="num" inputmode="numeric" value={it.sets} onchange={(e) => (it.sets = int(e.currentTarget.value, 1))} />
            </label>
            <label class="field">
              Reps
              <div class="range">
                <input class="num" inputmode="numeric" value={it.repMin} onchange={(e) => (it.repMin = int(e.currentTarget.value, 1))} />
                <span class="faint">–</span>
                <input
                  class="num"
                  inputmode="numeric"
                  value={it.repMax}
                  onchange={(e) => (it.repMax = Math.max(it.repMin, int(e.currentTarget.value, 1)))}
                />
              </div>
            </label>
            <label class="field">
              RIR
              <input
                class="num"
                inputmode="numeric"
                placeholder="–"
                value={it.rir ?? ""}
                onchange={(e) => (it.rir = e.currentTarget.value === "" ? null : int(e.currentTarget.value))}
              />
            </label>
            <label class="field">
              Rest
              <select bind:value={it.rest}>
                {#each RESTS as s}<option value={s}>{clock(s)}</option>{/each}
              </select>
            </label>
          </div>
        </div>
      {:else}
        <div class="empty card"><p>No exercises in this routine yet.</p></div>
      {/each}
    </div>

    <button class="btn block lg addex" onclick={() => (adding = true)}><Plus size={18} /> Add exercises</button>
    <p class="faint tip">
      The app uses the rep range for double progression: once every set reaches the top of the range, it suggests adding weight and
      starting again at the bottom.
    </p>
    <button class="btn ghost danger" onclick={remove}><Trash2 size={16} /> Delete routine</button>
  {/if}
</div>

{#if adding && r}
  <ExercisePicker
    similarTo={r.items.length ? app.exercise(r.items.at(-1)!.exerciseId) : undefined}
    onpick={add}
    onclose={() => (adding = false)}
  />
{/if}
{#if swapping != null && r}
  <ExercisePicker
    title="Replace exercise"
    single
    similarTo={app.exercise(r.items[swapping].exerciseId)}
    onpick={(ids) => {
      r.items[swapping!].exerciseId = ids[0];
      swapping = null;
    }}
    onclose={() => (swapping = null)}
  />
{/if}

<style>
  .item {
    padding: 10px 8px 12px 14px;
  }
  .item b {
    font-size: 15px;
  }
  .icon-btn:disabled {
    opacity: 0.3;
  }
  .del:hover {
    color: var(--danger);
  }
  .params {
    display: grid;
    grid-template-columns: 56px 1.4fr 56px 1.1fr;
    gap: 8px;
    margin-top: 6px;
    padding-right: 6px;
  }
  .params input {
    text-align: center;
    padding: 0 4px;
  }
  .range {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .addex {
    margin-top: 14px;
    color: var(--accent);
  }
  .tip {
    font-size: 12.5px;
    line-height: 1.5;
    margin: 14px 2px;
  }
</style>
