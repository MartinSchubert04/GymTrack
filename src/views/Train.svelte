<script lang="ts">
  // Entrenar: si hay uno en curso, el registro; si no, empezar vacio o desde una rutina.
  import { Play, Plus, ChevronRight, Pencil, Zap } from "@lucide/svelte";
  import Logger from "../components/Logger.svelte";
  import { app, uid } from "../lib/store.svelte";
  import { finishWorkout, startWorkout } from "../lib/actions.svelte";
  import { relDay } from "../lib/format";
  import { nav } from "../lib/nav.svelte";
  import { ask, rest, toast, unlockAudio } from "../lib/ui.svelte";
  import type { Routine } from "../lib/types";

  const active = $derived(app.data.active);

  const programs = $derived.by(() => {
    const m = new Map<string, Routine[]>();
    for (const r of app.data.routines) m.set(r.program || "My routines", [...(m.get(r.program || "My routines") ?? []), r]);
    return [...m.entries()];
  });

  const lastDone = $derived.by(() => {
    const m = new Map<string, number>();
    for (const w of app.data.workouts) if (w.routineId && !m.has(w.routineId)) m.set(w.routineId, w.start);
    return m;
  });

  /** La que sigue en el programa de la ultima rutina hecha (como "Next workout"). */
  const next = $derived.by(() => {
    const last = app.data.workouts.find((w) => w.routineId && app.data.routines.some((r) => r.id === w.routineId));
    if (!last) return app.data.routines[0] ?? null;
    const r = app.data.routines.find((x) => x.id === last.routineId)!;
    const same = app.data.routines.filter((x) => x.program === r.program);
    return same[(same.indexOf(r) + 1) % same.length];
  });

  function start(r?: Routine) {
    unlockAudio();
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    startWorkout(r);
    scrollTo({ top: 0 });
  }

  async function finish() {
    if (!active) return;
    const pending = active.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    const done = active.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    if (!done) {
      const ok = await ask({ title: "Nothing logged yet", body: "No set is checked. Discard this workout?", confirm: "Discard", danger: true });
      if (ok) {
        app.data.active = null;
        rest.stop();
      }
      return;
    }
    if (pending) {
      const ok = await ask({
        title: "Finish workout?",
        body: `${pending} set${pending === 1 ? " isn't" : "s aren't"} checked and will be dropped.`,
        confirm: "Finish",
      });
      if (!ok) return;
    }
    const saved = finishWorkout();
    rest.stop();
    if (saved) {
      toast("Workout saved", "ok");
      nav.go("history");
      nav.push({ name: "workout", id: saved.id });
    }
  }

  async function discard() {
    const ok = await ask({ title: "Discard workout?", body: "Everything logged in this session is lost.", confirm: "Discard", danger: true });
    if (ok) {
      app.data.active = null;
      rest.stop();
    }
  }

  function newRoutine() {
    const r: Routine = { id: uid(), name: "New routine", program: "My routines", items: [] };
    app.data.routines.push(r);
    nav.push({ name: "routine", id: r.id });
  }

  const names = (r: Routine) => r.items.map((i) => app.exercise(i.exerciseId).name);
</script>

<div class="page">
  {#if active}
    <div class="page-head sticky">
      <input class="name grow" bind:value={active.name} aria-label="Workout name" />
      <button class="btn primary" onclick={finish}>Finish</button>
    </div>
    <Logger workout={active} live />
    <button class="btn ghost danger block discard" onclick={discard}>Discard workout</button>
  {:else}
    <div class="page-head">
      <h1 class="grow">Train</h1>
    </div>

    {#if next}
      <button class="next card stagger" onclick={() => start(next)}>
        <div class="tag"><Zap size={14} /> Up next · {next.program}</div>
        <div class="row">
          <div class="grow">
            <div class="nname">{next.name}</div>
            <div class="faint ellipsis small">{names(next).join(", ")}</div>
          </div>
          <span class="play"><Play size={20} fill="currentColor" /></span>
        </div>
      </button>
    {/if}

    <button class="btn block lg empty-start" onclick={() => start()}><Plus size={18} /> Start empty workout</button>

    {#each programs as [program, routines], pi}
      <div class="section-title">
        <span class="grow">{program}</span>
        {#if pi === 0}<button class="btn sm ghost" onclick={newRoutine}><Plus size={15} /> New routine</button>{/if}
      </div>
      <div class="routines">
        {#each routines as r, i (r.id)}
          <div class="routine card stagger" style="--i: {i + pi * 3}">
            <button class="info" onclick={() => nav.push({ name: "routine", id: r.id })}>
              <div class="row">
                <b class="grow ellipsis">{r.name}</b>
                <Pencil size={14} class="faint" />
              </div>
              <div class="faint small">{r.items.length} exercises · {lastDone.has(r.id) ? relDay(lastDone.get(r.id)!) : "Not done yet"}</div>
              <ul>
                {#each names(r).slice(0, 4) as n}<li class="ellipsis">{n}</li>{/each}
                {#if r.items.length > 4}<li class="faint">+{r.items.length - 4} more</li>{/if}
              </ul>
            </button>
            <button class="btn block start" onclick={() => start(r)}><Play size={15} /> Start</button>
          </div>
        {/each}
      </div>
    {/each}
    {#if !programs.length}
      <div class="section-title"><span class="grow">Routines</span></div>
      <button class="btn" onclick={newRoutine}><Plus size={15} /> New routine</button>
    {/if}
  {/if}
</div>

<style>
  .sticky {
    position: sticky;
    top: 0;
    z-index: 5;
    margin: -18px -16px 14px;
    padding: calc(12px + env(safe-area-inset-top)) 16px 12px;
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--line);
  }
  .name {
    font-size: 19px;
    font-weight: 660;
    letter-spacing: -0.02em;
    background: none;
    border-color: transparent;
    padding-left: 4px;
  }
  .name:focus-visible {
    background: var(--panel-2);
  }
  .discard {
    margin-top: 10px;
  }
  .next {
    display: block;
    width: 100%;
    text-align: left;
    padding: 16px;
    margin-bottom: 12px;
    background:
      radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%),
      var(--panel);
    border-color: color-mix(in srgb, var(--accent) 30%, var(--line));
    transition: transform 0.15s;
  }
  .next:active {
    transform: scale(0.985);
  }
  .tag {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
    margin-bottom: 8px;
  }
  .nname {
    font-size: 22px;
    font-weight: 680;
    letter-spacing: -0.02em;
  }
  .small {
    font-size: 12.5px;
    margin-top: 3px;
  }
  .play {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--primary-bg);
    color: var(--accent-ink);
    flex: none;
    box-shadow: 0 6px 20px -8px var(--accent);
  }
  .empty-start {
    margin-bottom: 6px;
  }
  .routines {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
    gap: 10px;
  }
  .routine {
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .info {
    text-align: left;
    flex: 1;
  }
  .info b {
    font-size: 16px;
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 10px 0 0;
    display: grid;
    gap: 3px;
    font-size: 13px;
    color: var(--text-2);
  }
  .start {
    height: 36px;
  }
</style>
