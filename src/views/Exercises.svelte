<script lang="ts">
  // Ejercicios: los que hiciste primero (con su 1RM estimado y tendencia), despues el resto.
  import { Search, Plus } from "@lucide/svelte";
  import Spark from "../components/Spark.svelte";
  import ExerciseForm from "../components/ExerciseForm.svelte";
  import { app } from "../lib/store.svelte";
  import { fw, unit } from "../lib/actions.svelte";
  import { relDay } from "../lib/format";
  import { MUSCLES, muscleLabel } from "../lib/library";
  import { sessions } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import type { Muscle } from "../lib/types";

  let q = $state("");
  let muscle = $state<Muscle | "all">("all");
  let creating = $state(false);

  // Una pasada por el historial: sesiones de cada ejercicio.
  const byEx = $derived.by(() => {
    const ids = new Set(app.data.workouts.flatMap((w) => w.entries.map((e) => e.exerciseId)));
    const m = new Map<string, ReturnType<typeof sessions>>();
    for (const id of ids) m.set(id, sessions(app.data.workouts, id, app.data.settings.formula));
    return m;
  });

  const list = $derived.by(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return app.data.exercises
      .filter((e) => !e.hidden && (muscle === "all" || e.muscle === muscle))
      .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)))
      .map((e) => ({ e, s: byEx.get(e.id) ?? [] }))
      .sort((a, b) => (b.s.at(-1)?.start ?? 0) - (a.s.at(-1)?.start ?? 0) || a.e.name.localeCompare(b.e.name));
  });
  const done = $derived(list.filter((x) => x.s.length));
  const rest = $derived(list.filter((x) => !x.s.length));
</script>

<div class="page">
  <div class="page-head">
    <h1 class="grow">Exercises</h1>
    <button class="btn sm" onclick={() => (creating = true)}><Plus size={16} /> New</button>
  </div>

  <div class="filters">
    <label class="inbox">
      <Search size={17} />
      <input placeholder="Search" bind:value={q} />
    </label>
    <div class="chips">
      <button class="chip" class:on={muscle === "all"} onclick={() => (muscle = "all")}>All</button>
      {#each MUSCLES as m}
        <button class="chip" class:on={muscle === m.id} onclick={() => (muscle = m.id)}>{m.label}</button>
      {/each}
    </div>
  </div>

  {#if done.length}
    <div class="section-title"><span class="grow">Your exercises</span><span class="faint">Est. 1RM</span></div>
    <div class="card list">
      {#each done as { e, s }, i (e.id)}
        {@const best = Math.max(...s.map((x) => x.e1rm))}
        <button class="tap stagger" style="--i: {i}" onclick={() => nav.push({ name: "exercise", id: e.id })}>
          <div class="grow">
            <div class="name ellipsis">{e.name}</div>
            <div class="faint meta">{muscleLabel(e.muscle)} · {s.length} sessions · {relDay(s.at(-1)!.start)}</div>
          </div>
          <Spark values={s.slice(-10).map((x) => x.e1rm || x.maxReps)} />
          <div class="val num">{best ? `${fw(best)}` : `${Math.max(...s.map((x) => x.maxReps))}`}<small>{best ? unit() : "reps"}</small></div>
        </button>
      {/each}
    </div>
  {/if}

  {#if rest.length}
    <div class="section-title">{done.length ? "Library" : "All exercises"}</div>
    <div class="card list">
      {#each rest as { e } (e.id)}
        <button class="tap" onclick={() => nav.push({ name: "exercise", id: e.id })}>
          <div class="grow">
            <div class="name ellipsis">{e.name}</div>
            <div class="faint meta">{muscleLabel(e.muscle)} · {e.equipment}{e.custom ? " · custom" : ""}</div>
          </div>
        </button>
      {/each}
    </div>
  {/if}
</div>

{#if creating}
  <ExerciseForm name={q} onclose={() => (creating = false)} />
{/if}

<style>
  .filters {
    display: grid;
    gap: 10px;
  }
  .name {
    font-weight: 560;
  }
  .meta {
    font-size: 12.5px;
    margin-top: 2px;
  }
  .val {
    min-width: 64px;
    text-align: right;
    font-weight: 650;
    font-size: 15px;
  }
  .val small {
    font-size: 11px;
    color: var(--text-3);
    margin-left: 2px;
    font-weight: 500;
  }
</style>
