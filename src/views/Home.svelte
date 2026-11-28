<script lang="ts">
  // Inicio: la semana en numeros, constancia, volumen por musculo contra el rango
  // recomendado (con ejercicios para lo que va atrasado), records recientes y peso corporal.
  import { Settings, Play, Flame, Trophy, Scale, ChevronRight, Upload, Sparkles, Download } from "@lucide/svelte";
  import { backupDue, daysSinceBackup, exportBackup } from "../lib/backup.svelte";
  import Heatmap from "../components/Heatmap.svelte";
  import { app } from "../lib/store.svelte";
  import { fw, unit } from "../lib/actions.svelte";
  import { clock, compact, relDay, weekStart } from "../lib/format";
  import { MUSCLES } from "../lib/library";
  import { forMuscle, muscleSets, prEvents, setsByDay, summary, weekStreak } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";
  import { demoData } from "../lib/demo";
  import { toast } from "../lib/ui.svelte";
  import type { Muscle } from "../lib/types";

  const s = $derived(app.data.settings);
  const wks = $derived(app.data.workouts);
  const DAY = 86_400_000;
  const thisWeek = weekStart(Date.now());

  const week = $derived.by(() => {
    const cur = wks.filter((w) => w.start >= thisWeek);
    const prev = wks.filter((w) => w.start >= thisWeek - 7 * DAY && w.start < thisWeek);
    const agg = (l: typeof wks) =>
      l.reduce(
        (a, w) => {
          const x = summary(w);
          return { n: a.n + 1, sets: a.sets + x.sets, volume: a.volume + x.volume };
        },
        { n: 0, sets: 0, volume: 0 },
      );
    return { cur: agg(cur), prev: agg(prev) };
  });

  const streak = $derived(weekStreak(wks));
  const heat = $derived(setsByDay(wks));

  // Volumen: semana en curso, o la anterior si esta recien empieza (lunes sin entrenar).
  // svelte-ignore state_referenced_locally
  let which = $state<"this" | "last">(app.data.workouts.some((w) => w.start >= weekStart(Date.now())) ? "this" : "last");
  const vol = $derived(muscleSets(wks, (id) => app.exercise(id), which === "this" ? thisWeek : thisWeek - 7 * DAY));
  const maxVol = $derived(Math.max(s.volumeMax + 4, ...vol.values()));
  const used = $derived(new Set(wks.flatMap((w) => w.entries.map((e) => e.exerciseId))));

  /** Musculos debajo del minimo (la semana pasada, que ya esta cerrada) con 2 ejercicios para sumar. */
  const behind = $derived.by(() => {
    const last = muscleSets(wks, (id) => app.exercise(id), thisWeek - 7 * DAY);
    if (!wks.length) return [];
    return MUSCLES.filter((m) => m.id !== "forearms" && (last.get(m.id) ?? 0) < s.volumeMin)
      .map((m) => ({ m, sets: last.get(m.id) ?? 0, ex: forMuscle(m.id, app.data.exercises, used).slice(0, 2) }))
      .sort((a, b) => a.sets - b.sets)
      .slice(0, 3);
  });

  const prs = $derived(prEvents(wks, s.formula).slice(-6).reverse());

  const body = $derived([...app.data.body].sort((a, b) => a.date.localeCompare(b.date)));
  const bodyLast = $derived(body.at(-1));
  const body30 = $derived.by(() => {
    if (!bodyLast) return null;
    const cutoff = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10);
    const old = body.find((b) => b.date >= cutoff);
    return old ? bodyLast.weight - old.weight : null;
  });

  let now = $state(Date.now());
  $effect(() => {
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 19 ? "Good afternoon" : "Good evening";

  function delta(cur: number, prev: number) {
    if (!prev) return null;
    const d = Math.round(((cur - prev) / prev) * 100);
    return d;
  }

  function loadDemo() {
    const d = demoData();
    app.data.workouts = d.workouts;
    app.data.body = d.body;
    toast(`Loaded ${d.workouts.length} sample workouts`, "ok");
  }

  const label = (m: Muscle) => MUSCLES.find((x) => x.id === m)!.label;
</script>

<div class="page">
  <div class="page-head">
    <div class="grow">
      <div class="sub">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
      <h1>{greet}</h1>
    </div>
    <button class="icon-btn" aria-label="Settings" onclick={() => nav.push({ name: "settings" })}><Settings size={21} /></button>
  </div>

  {#if app.data.active}
    <button class="resume card" onclick={() => nav.go("train")}>
      <span class="dot"></span>
      <div class="grow">
        <b>{app.data.active.name}</b>
        <div class="faint num">In progress · {clock((now - app.data.active.start) / 1000)}</div>
      </div>
      <span class="btn sm primary">Resume</span>
    </button>
  {/if}

  {#if backupDue()}
    {@const d = daysSinceBackup()}
    <div class="backup card">
      <Download size={18} />
      <div class="grow">
        <b>Back up your workouts</b>
        <div class="faint small">{d == null ? "No backup yet" : `Last backup ${d} days ago`} · the data lives only on this phone</div>
      </div>
      <button class="btn sm primary" onclick={exportBackup}>Export</button>
    </div>
  {/if}

  {#if !wks.length}
    <div class="welcome card">
      <h2>Track every set, see every gain</h2>
      <p class="muted">
        Log your workouts, and each exercise gets its own history: estimated 1RM, top sets, volume and rep records, plus a suggested
        load for next time.
      </p>
      <div class="row wrap">
        <button class="btn primary" onclick={() => nav.go("train")}><Play size={16} /> Start a workout</button>
        <button class="btn" onclick={loadDemo}><Sparkles size={16} /> Load sample data</button>
        <button class="btn ghost" onclick={() => nav.push({ name: "settings" })}><Upload size={16} /> Import from Strong or Hevy</button>
      </div>
    </div>
  {:else}
    <div class="stats">
      <div class="stat card stagger" style="--i: 0">
        <div class="label">Workouts this week</div>
        <div class="value">{week.cur.n}</div>
        <div class="delta">{week.prev.n} last week</div>
      </div>
      <div class="stat card stagger" style="--i: 1">
        <div class="label">Sets this week</div>
        <div class="value">{week.cur.sets}</div>
        {#if delta(week.cur.sets, week.prev.sets) != null}
          {@const d = delta(week.cur.sets, week.prev.sets)!}
          <div class="delta">{week.prev.sets} last week</div>
        {/if}
      </div>
      <div class="stat card stagger" style="--i: 2">
        <div class="label">Volume this week</div>
        <div class="value">{compact(+fw(week.cur.volume))}<small>{unit()}</small></div>
        <div class="delta">{compact(+fw(week.prev.volume))} last week</div>
      </div>
      <div class="stat card stagger" style="--i: 3">
        <div class="label">Week streak</div>
        <div class="value row"><Flame size={20} class="flame" /> {streak}</div>
        <div class="delta">weeks in a row</div>
      </div>
    </div>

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
      {#each MUSCLES as m}
        {@const v = vol.get(m.id) ?? 0}
        <div class="vrow">
          <span class="vname">{m.label}</span>
          <div class="track">
            <div class="band" style="left: {(s.volumeMin / maxVol) * 100}%; width: {((s.volumeMax - s.volumeMin) / maxVol) * 100}%"></div>
            <div
              class="bar"
              class:low={v < s.volumeMin}
              class:high={v > s.volumeMax}
              style="width: {(v / maxVol) * 100}%"
            ></div>
          </div>
          <span class="vval num">{+v.toFixed(1)}</span>
        </div>
      {/each}
      <div class="legend faint">
        <span class="key band-key"></span> Target {s.volumeMin}–{s.volumeMax} sets · secondary muscles count half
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
          <button class="tap" onclick={() => nav.push({ name: "exercise", id: p.exerciseId })}>
            <div class="grow">
              <div class="pname">{app.exercise(p.exerciseId).name}</div>
              <div class="faint small">{relDay(p.start)}</div>
            </div>
            <span class="chip pr num">{p.weight ? `${fw(p.weight)} ${unit()} × ${p.reps}` : `${p.reps} reps`}</span>
          </button>
        {/each}
      </div>
    {/if}
  {/if}

  <div class="section-title">Body weight</div>
  <button class="card tap bw" onclick={() => nav.go("body")}>
    <Scale size={20} class="faint" />
    <div class="grow">
      {#if bodyLast}
        <b class="num">{fw(bodyLast.weight)} {unit()}</b>
        <div class="faint small">
          {#if body30 != null}{body30 >= 0 ? "+" : ""}{(+fw(body30)).toFixed(1)} {unit()} in 30 days{:else}Logged {bodyLast.date}{/if}
        </div>
      {:else}
        <b>Log your body weight</b>
        <div class="faint small">See the trend next to your lifts</div>
      {/if}
    </div>
    <ChevronRight size={18} class="faint" />
  </button>
</div>

<style>
  .resume {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 14px;
    margin-bottom: 14px;
    text-align: left;
    border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent);
    animation: breathe 1.6s ease-in-out infinite alternate;
  }
  @keyframes breathe {
    to {
      box-shadow: 0 0 0 7px color-mix(in srgb, var(--accent) 5%, transparent);
    }
  }
  .backup {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    margin-bottom: 14px;
    border-color: color-mix(in srgb, var(--warn) 35%, var(--line));
  }
  .backup > :global(svg) {
    color: var(--warn);
    flex: none;
  }
  .welcome {
    padding: 22px 20px;
    background:
      radial-gradient(120% 120% at 100% 0%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 60%),
      var(--panel);
  }
  .welcome h2 {
    margin: 0 0 8px;
    font-size: 21px;
    letter-spacing: -0.02em;
  }
  .welcome p {
    margin: 0 0 16px;
    line-height: 1.55;
  }
  .wrap {
    flex-wrap: wrap;
  }
  .stats {
    grid-template-columns: repeat(2, 1fr);
  }
  @media (min-width: 700px) {
    .stats {
      grid-template-columns: repeat(4, 1fr);
    }
  }
  .stats :global(.flame) {
    color: var(--warn);
  }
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
  .bw {
    border-radius: var(--radius);
  }
  .bw b {
    font-size: 16px;
  }
</style>
