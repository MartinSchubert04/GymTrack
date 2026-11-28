<script lang="ts">
  // Un entrenamiento guardado: resumen, records y sets. Se puede editar, repetir, guardar
  // como rutina o borrar.
  import { ArrowLeft, Pencil, Check, Trophy, Repeat, BookmarkPlus, Trash2 } from "@lucide/svelte";
  import Logger from "../components/Logger.svelte";
  import { app, uid } from "../lib/store.svelte";
  import { fw, newEntry, routineFrom, unit } from "../lib/actions.svelte";
  import { compact, date, duration } from "../lib/format";
  import { prEvents, summary, working } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import { ask, toast } from "../lib/ui.svelte";

  let { id }: { id: string } = $props();

  const wk = $derived(app.data.workouts.find((w) => w.id === id));
  const sum = $derived(wk ? summary(wk) : null);
  const prs = $derived(wk ? prEvents(app.data.workouts, app.data.settings.formula).filter((p) => p.workoutId === wk.id) : []);
  const prIds = $derived(new Set(prs.map((p) => p.exerciseId)));
  let editing = $state(false);

  async function remove() {
    if (!wk) return;
    const ok = await ask({ title: "Delete workout?", body: `${wk.name}, ${date(wk.start)}. This can't be undone.`, confirm: "Delete", danger: true });
    if (!ok) return;
    app.data.workouts = app.data.workouts.filter((w) => w.id !== id);
    nav.back();
  }

  async function repeat() {
    if (!wk) return;
    if (app.data.active && !(await ask({ title: "Replace current workout?", body: "There's a workout in progress.", confirm: "Replace", danger: true })))
      return;
    app.data.active = {
      id: uid(),
      name: wk.name,
      start: Date.now(),
      end: null,
      routineId: wk.routineId,
      note: "",
      entries: wk.entries.map((e) => newEntry(e.exerciseId, e.target, working(e).length || e.sets.length)),
    };
    nav.go("train");
  }

  function saveRoutine() {
    if (!wk) return;
    const r = routineFrom(wk);
    app.data.routines.push(r);
    toast(`Routine "${r.name}" saved`, "ok");
    nav.push({ name: "routine", id: r.id });
  }

  const kindLabel = (k: string, n: number) => (k === "warmup" ? "W" : k === "drop" ? "D" : k === "failure" ? "F" : String(n));
</script>

<div class="page">
  <div class="page-head">
    <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
    <div class="grow">
      {#if wk && editing}
        <input class="title-in" bind:value={wk.name} />
      {:else}
        <h1 class="ellipsis">{wk?.name ?? "Workout"}</h1>
      {/if}
    </div>
    {#if wk}
      <button class="btn sm {editing ? 'primary' : ''}" onclick={() => (editing = !editing)}>
        {#if editing}<Check size={15} /> Done{:else}<Pencil size={15} /> Edit{/if}
      </button>
    {/if}
  </div>

  {#if !wk || !sum}
    <div class="empty"><h3>Workout not found</h3></div>
  {:else if editing}
    <p class="faint when">{date(wk.start, { year: "numeric" })}</p>
    <Logger workout={wk} live={false} />
  {:else}
    <p class="faint when">
      {date(wk.start, { year: "numeric" })} · {new Date(wk.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
    </p>

    <div class="stats four">
      <div class="stat card"><div class="label">Duration</div><div class="value">{duration(sum.duration)}</div></div>
      <div class="stat card"><div class="label">Volume</div><div class="value">{compact(+fw(sum.volume))}<small>{unit()}</small></div></div>
      <div class="stat card"><div class="label">Sets</div><div class="value">{sum.sets}</div></div>
      <div class="stat card"><div class="label">Records</div><div class="value">{prs.length}</div></div>
    </div>

    {#if prs.length}
      <div class="section-title"><Trophy size={14} /> Records</div>
      <div class="card list">
        {#each prs as p}
          <button class="tap" onclick={() => nav.push({ name: "exercise", id: p.exerciseId })}>
            <span class="grow">{app.exercise(p.exerciseId).name}</span>
            <span class="chip pr num">{p.weight ? `${fw(p.weight)} ${unit()} × ${p.reps}` : `${p.reps} reps`}</span>
          </button>
        {/each}
      </div>
    {/if}

    <div class="section-title">Exercises</div>
    <div class="stack">
      {#each wk.entries as e, i (e.id)}
        {@const ex = app.exercise(e.exerciseId)}
        <div class="card ex stagger" style="--i: {i}">
          <button class="exname" onclick={() => nav.push({ name: "exercise", id: ex.id })}>
            {ex.name}
            {#if prIds.has(ex.id)}<Trophy size={14} class="trophy" />{/if}
          </button>
          {#if e.note}<p class="note faint">{e.note}</p>{/if}
          <table>
            <tbody>
              {#each e.sets as s, k}
                <tr class:warm={s.kind === "warmup"}>
                  <td class="k">{kindLabel(s.kind, e.sets.slice(0, k + 1).filter((x) => x.kind !== "warmup").length)}</td>
                  <td class="num">{s.weight ? `${fw(s.weight)} ${unit()} × ${s.reps}` : `${s.reps} reps`}</td>
                  <td class="faint num r">{s.rir != null ? `RIR ${s.rir}` : ""}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/each}
    </div>

    <div class="actions">
      <button class="btn" onclick={repeat}><Repeat size={16} /> Repeat</button>
      <button class="btn" onclick={saveRoutine}><BookmarkPlus size={16} /> Save as routine</button>
      <button class="btn danger" onclick={remove}><Trash2 size={16} /> Delete</button>
    </div>
  {/if}
</div>

<style>
  .when {
    margin: -8px 0 16px 44px;
    font-size: 13px;
  }
  .title-in {
    font-size: 19px;
    font-weight: 650;
  }
  .ex {
    padding: 12px 14px;
  }
  .exname {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 640;
    font-size: 15.5px;
    color: var(--accent);
    text-align: left;
  }
  .exname :global(.trophy) {
    color: var(--pr);
  }
  .note {
    margin: 4px 0 0;
    font-size: 13px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
  }
  td {
    padding: 4px 0;
    font-size: 14px;
  }
  td.k {
    width: 30px;
    color: var(--text-3);
    font-weight: 600;
  }
  tr.warm td.k {
    color: var(--warn);
  }
  tr.warm td {
    color: var(--text-2);
  }
  .r {
    text-align: right;
    font-size: 12.5px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 22px;
  }
</style>
