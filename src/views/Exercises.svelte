<script lang="ts">
  // Ejercicios: los que hiciste primero (con su 1RM estimado y tendencia, o la sesion mas larga
  // si es cardio), despues el resto.
  import { Search, Plus } from "@lucide/svelte";
  import Spark from "../components/Spark.svelte";
  import ExerciseForm from "../components/ExerciseForm.svelte";
  import { app } from "../lib/store.svelte";
  import { exUnit, f1 } from "../lib/actions.svelte";
  import { dec1, relDay } from "../lib/format";
  import { MUSCLES, isCardio, muscleLabel } from "../lib/library";
  import { cardioSessions, sessions } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import type { Muscle } from "../lib/types";

  let q = $state("");
  let muscle = $state<Muscle | "all">("all");
  let creating = $state(false);

  /** Lo que muestra la lista de un ejercicio hecho: sesiones, la ultima, tendencia y la mejor marca. */
  interface Done {
    n: number;
    last: number;
    spark: number[];
    best: string;
    unit: string;
  }

  // Una pasada por el historial: sesiones de cada ejercicio.
  const byEx = $derived.by(() => {
    const ids = new Set(app.data.workouts.flatMap((w) => w.entries.map((e) => e.exerciseId)));
    const m = new Map<string, Done>();
    for (const id of ids) {
      if (isCardio(app.exercise(id))) {
        const s = cardioSessions(app.data.workouts, id);
        if (!s.length) continue;
        const best = Math.max(...s.map((x) => x.minutes));
        m.set(id, { n: s.length, last: s.at(-1)!.start, spark: s.slice(-10).map((x) => x.minutes), best: dec1(best), unit: "min" });
      } else {
        const s = sessions(app.data.workouts, id, app.data.settings.formula);
        if (!s.length) continue;
        const best = Math.max(...s.map((x) => x.e1rm));
        m.set(id, {
          n: s.length,
          last: s.at(-1)!.start,
          spark: s.slice(-10).map((x) => x.e1rm || x.maxReps),
          best: best ? f1(best, exUnit(id)) : String(Math.max(...s.map((x) => x.maxReps))),
          unit: best ? exUnit(id) : "reps",
        });
      }
    }
    return m;
  });

  const list = $derived.by(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return app.data.exercises
      .filter((e) => !e.hidden && (muscle === "all" || e.muscle === muscle))
      .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)))
      .map((e) => ({ e, s: byEx.get(e.id) }))
      .sort((a, b) => (b.s?.last ?? 0) - (a.s?.last ?? 0) || a.e.name.localeCompare(b.e.name));
  });
  const done = $derived(list.flatMap(({ e, s }) => (s ? [{ e, s }] : [])));
  const rest = $derived(list.filter((x) => !x.s));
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
    <div class="section-title"><span class="grow">Your exercises</span><span class="faint">Best</span></div>
    <div class="card list">
      {#each done as { e, s }, i (e.id)}
        <button class="tap stagger" style="--i: {i}" onclick={() => nav.push({ name: "exercise", id: e.id })}>
          <div class="grow">
            <div class="name ellipsis">{e.name}</div>
            <div class="faint meta">{muscleLabel(e.muscle)} · {s.n} sessions · {relDay(s.last)}</div>
          </div>
          <Spark values={s.spark} />
          <div class="val num">{s.best}<small>{s.unit}</small></div>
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
