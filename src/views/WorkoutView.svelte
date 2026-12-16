<script lang="ts">
  // Un entrenamiento guardado: resumen, records y sets. Se puede editar (tambien la fecha, por
  // si se anoto otro dia), guardar como rutina o borrar.
  import { ArrowLeft, Pencil, Check, Trophy, BookmarkPlus, Trash2 } from "@lucide/svelte";
  import Logger from "../components/Logger.svelte";
  import { app } from "../lib/store.svelte";
  import { exUnit, fw, routineFrom, unit } from "../lib/actions.svelte";
  import { cardioLine, compact, date, dayKey, dec1 } from "../lib/format";
  import { prEvents, summary } from "../lib/stats";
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

  /**
   * Cambia el dia (deja la hora). Si era el registro de hoy de un dia de la rutina, se suelta:
   * los cambios de hoy en Home ya no lo pisan.
   */
  function setDate(v: string) {
    if (!wk || !v) return;
    const [y, m, d] = v.split("-").map(Number);
    const t = new Date(wk.start);
    t.setFullYear(y, m - 1, d);
    wk.start = t.getTime();
    for (const r of app.data.routines) if (r.log?.workoutId === wk.id) r.log = undefined;
    app.data.workouts.sort((a, b) => b.start - a.start);
  }

  function saveRoutine() {
    if (!wk) return;
    const r = routineFrom(wk);
    app.data.routines.push(r);
    toast(`"${r.name}" added to your routine`, "ok");
    nav.go("home");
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
    <label class="when-in">
      <span class="faint">Date</span>
      <input type="date" value={dayKey(wk.start)} onchange={(e) => setDate(e.currentTarget.value)} />
    </label>
    <Logger workout={wk} />
  {:else}
    <p class="faint when">
      {date(wk.start, { year: "numeric" })} · {new Date(wk.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
    </p>

    <!-- Solo cardio: sin volumen ni sets (darian 0). -->
    {@const strength = sum.sets > 0 || !sum.minutes}
    <div class="stats" class:four={strength && sum.minutes > 0}>
      {#if strength}
        <div class="stat card"><div class="label">Volume</div><div class="value">{compact(+fw(sum.volume))}<small>{unit()}</small></div></div>
        <div class="stat card"><div class="label">Sets</div><div class="value">{sum.sets}</div></div>
      {/if}
      {#if sum.minutes}
        <div class="stat card"><div class="label">Cardio</div><div class="value">{dec1(sum.minutes)}<small>min</small></div></div>
      {/if}
      <div class="stat card"><div class="label">Records</div><div class="value">{prs.length}</div></div>
    </div>

    {#if prs.length}
      <div class="section-title"><Trophy size={14} /> Records</div>
      <div class="card list">
        {#each prs as p}
          {@const pu = exUnit(p.exerciseId)}
          <button class="tap" onclick={() => nav.push({ name: "exercise", id: p.exerciseId })}>
            <span class="grow">{app.exercise(p.exerciseId).name}</span>
            <span class="chip pr num">{p.weight ? `${fw(p.weight, pu)} ${pu} × ${p.reps}` : `${p.reps} reps`}</span>
          </button>
        {/each}
      </div>
    {/if}

    <div class="section-title">Exercises</div>
    <div class="stack">
      {#each wk.entries as e, i (e.id)}
        {@const ex = app.exercise(e.exerciseId)}
        {@const eu = exUnit(ex.id)}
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
                  <td class="num">
                    {s.min ? cardioLine([s], eu) : s.weight ? `${fw(s.weight, eu)} ${eu} × ${s.reps}` : `${s.reps} reps`}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/each}
    </div>

    <div class="actions">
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
  .when-in {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: -6px 0 16px 44px;
    font-size: 13px;
  }
  .when-in input {
    width: auto;
    height: 36px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 22px;
  }
</style>
