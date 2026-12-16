<script lang="ts">
  // Un ejercicio: grafico de progreso (1RM estimado, set mas pesado, volumen o reps),
  // marcas por repeticiones, ejercicios parecidos y cada sesion. Si es cardio, el grafico es
  // de minutos, distancia o velocidad, con sus mejores marcas.
  import { ArrowLeft, Pencil, Sparkles, ChevronRight, Trophy } from "@lucide/svelte";
  import LineChart from "../components/LineChart.svelte";
  import Seg from "../components/Seg.svelte";
  import ExerciseForm from "../components/ExerciseForm.svelte";
  import { app } from "../lib/store.svelte";
  import { distU, exUnit, f1, fdist, fsp, fw, speedU } from "../lib/actions.svelte";
  import { cardioLine, compact, date, dec1, relDay, toSpeed, toUnit } from "../lib/format";
  import { EQUIPMENT, PATTERNS, isCardio, muscleLabel } from "../lib/library";
  import { cardioSessions, repMaxes, sessions, similar, weightFor } from "../lib/stats";
  import { nav } from "../lib/nav.svelte";

  let { id }: { id: string } = $props();

  const ex = $derived(app.exercise(id));
  const f = $derived(app.data.settings.formula);
  const all = $derived(sessions(app.data.workouts, id, f));
  const bodyweight = $derived(all.length > 0 && all.every((s) => s.topWeight === 0));
  const cardio = $derived(isCardio(ex));
  const runs = $derived(cardio ? cardioSessions(app.data.workouts, id) : []);
  const count = $derived(cardio ? runs.length : all.length);

  type Metric = "e1rm" | "top" | "volume" | "reps" | "min" | "dist" | "speed";
  const CARDIO: Metric[] = ["min", "dist", "speed"];
  let metric = $state<Metric>("e1rm");
  $effect(() => {
    if (cardio !== CARDIO.includes(metric)) metric = cardio ? "min" : "e1rm";
    else if (bodyweight && (metric === "e1rm" || metric === "top")) metric = "reps";
  });
  let range = $state<"1m" | "3m" | "6m" | "1y" | "all">("all");
  const DAY = 86_400_000;
  const DAYS = { "1m": 30, "3m": 91, "6m": 182, "1y": 365, all: 0 };
  const since = $derived(range === "all" ? 0 : Date.now() - DAYS[range] * DAY);
  const shown = $derived(all.filter((s) => s.start >= since));

  const u = $derived(exUnit(id));
  const value = (s: (typeof all)[number], m: Metric) =>
    m === "e1rm" ? toUnit(s.e1rm, u) : m === "top" ? toUnit(s.topWeight, u) : m === "volume" ? toUnit(s.volume, u) : s.maxReps;
  const cardioValue = (s: (typeof runs)[number], m: Metric) =>
    m === "dist" ? toSpeed(s.km, u) : m === "speed" ? toSpeed(s.speed, u) : s.minutes;
  const points = $derived(
    cardio
      ? runs
          .filter((s) => s.start >= since)
          .map((s) => ({ x: s.start, y: cardioValue(s, metric), label: `${cardioLine(s.sets, u)} · ${date(s.start)}` }))
      : shown.map((s) => ({
          x: s.start,
          y: value(s, metric),
          label:
            metric === "top"
              ? `${fw(s.topWeight, u)} × ${s.topReps} · ${date(s.start)}`
              : metric === "e1rm"
                ? `from ${fw(s.topWeight, u)} × ${s.topReps} · ${date(s.start)}`
                : date(s.start),
        })),
  );
  const fmt = (v: number) => (metric === "volume" ? compact(v) : dec1(v));
  const metricUnit = $derived(
    metric === "reps" ? "reps" : metric === "min" ? "min" : metric === "dist" ? distU(u) : metric === "speed" ? speedU(u) : u,
  );

  // Mejores marcas de cardio: la sesion mas larga, la de mas distancia y la mas rapida.
  const top = (key: "minutes" | "km" | "speed") => runs.reduce((a, b) => (b[key] > a[key] ? b : a), runs[0]);
  const longest = $derived(runs.length ? top("minutes") : null);
  const farthest = $derived(runs.length ? top("km") : null);
  const fastest = $derived(runs.length ? top("speed") : null);

  const change = $derived.by(() => {
    if (points.length < 2) return null;
    const a = points[0].y,
      b = points.at(-1)!.y;
    if (!a) return null;
    return { abs: b - a, pct: ((b - a) / a) * 100 };
  });

  const best = $derived(all.length ? all.reduce((a, b) => (b.e1rm > a.e1rm ? b : a)) : null);
  const heaviest = $derived(all.length ? all.reduce((a, b) => (b.topWeight > a.topWeight ? b : a)) : null);
  const maxes = $derived(repMaxes(all));
  const bestE1 = $derived(best?.e1rm ?? 0);

  const used = $derived(new Set(app.data.workouts.flatMap((w) => w.entries.map((e) => e.exerciseId))));
  const sims = $derived(similar(ex, app.data.exercises, used));
  const variants = $derived(sims.filter((s) => s.kind === "variant").slice(0, 5));
  const sameMuscles = $derived(sims.filter((s) => s.kind === "same-muscles").slice(0, 5));

  let editing = $state(false);
  let showAll = $state(false);
  const history = $derived([...all].reverse().slice(0, showAll ? undefined : 8));
  const runHistory = $derived([...runs].reverse().slice(0, showAll ? undefined : 8));
</script>

<div class="page">
  <div class="page-head">
    <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
    <h1 class="grow ellipsis">{ex.name}</h1>
    <button class="icon-btn" aria-label="Edit exercise" onclick={() => (editing = true)}><Pencil size={18} /></button>
  </div>
  <div class="tags">
    <span class="chip accent">{muscleLabel(ex.muscle)}</span>
    {#each ex.secondary as m}<span class="chip">{muscleLabel(m)}</span>{/each}
    <span class="chip">{EQUIPMENT.find((e) => e.id === ex.equipment)?.label}</span>
    {#if !cardio}<span class="chip">{PATTERNS.find((p) => p.id === ex.pattern)?.label}</span>{/if}
  </div>

  {#if !count}
    <div class="empty card">
      <h3>No history yet</h3>
      <p>Log this exercise in a workout and its progress chart shows up here.</p>
    </div>
  {:else}
    <div class="card chart-card">
      <div class="controls">
        <Seg
          bind:value={metric}
          options={cardio
            ? [
                { value: "min", label: "Minutes" },
                { value: "dist", label: "Distance" },
                { value: "speed", label: "Speed" },
              ]
            : bodyweight
            ? [
                { value: "reps", label: "Best reps" },
                { value: "volume", label: "Volume" },
              ]
            : [
                { value: "e1rm", label: "Est. 1RM" },
                { value: "top", label: "Top set" },
                { value: "volume", label: "Volume" },
                { value: "reps", label: "Reps" },
              ]}
        />
      </div>
      <div class="headline">
        <div>
          <span class="big num">{points.length ? fmt(points.at(-1)!.y) : "–"}</span>
          <span class="unit">{metricUnit}</span>
        </div>
        {#if change}
          <span class="delta {change.abs > 0 ? 'up' : change.abs < 0 ? 'down' : ''}">
            {change.abs >= 0 ? "+" : ""}{fmt(change.abs)} {metricUnit} ({change.pct >= 0 ? "+" : ""}{change.pct.toFixed(1)}%)
            {range === "all" ? "since the first session" : `in ${range.toUpperCase()}`}
          </span>
        {/if}
      </div>
      {#if points.length}
        <LineChart {points} format={fmt} unit={metricUnit} zero={metric === "volume" || metric === "min" || metric === "dist"} />
      {:else}
        <div class="empty"><p>No sessions in this range.</p></div>
      {/if}
      <div class="ranges">
        <Seg
          bind:value={range}
          options={[
            { value: "1m", label: "1M" },
            { value: "3m", label: "3M" },
            { value: "6m", label: "6M" },
            { value: "1y", label: "1Y" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
    </div>

    <div class="stats tiles" class:four={cardio && !!fastest?.speed}>
      {#if cardio && longest && farthest && fastest}
        <div class="stat card">
          <div class="label">Longest</div>
          <div class="value">{dec1(longest.minutes)}<small>min</small></div>
          <div class="delta">{relDay(longest.start)}</div>
        </div>
        {#if fastest.speed}
          <div class="stat card">
            <div class="label">Farthest</div>
            <div class="value">{fdist(farthest.km, u)}<small>{distU(u)}</small></div>
            <div class="delta">{relDay(farthest.start)}</div>
          </div>
          <div class="stat card">
            <div class="label">Top speed</div>
            <div class="value">{fsp(fastest.speed, u)}<small>{speedU(u)}</small></div>
            <div class="delta">{relDay(fastest.start)}</div>
          </div>
        {/if}
      {:else if !bodyweight && best && heaviest}
        <div class="stat card">
          <div class="label">Best est. 1RM</div>
          <div class="value">{f1(best.e1rm, u)}<small>{u}</small></div>
          <div class="delta">{relDay(best.start)}</div>
        </div>
        <div class="stat card">
          <div class="label">Heaviest set</div>
          <div class="value">{fw(heaviest.topWeight, u)}<small>× {heaviest.topReps}</small></div>
          <div class="delta">{relDay(heaviest.start)}</div>
        </div>
      {:else}
        <div class="stat card">
          <div class="label">Best set</div>
          <div class="value">{Math.max(...all.map((s) => s.maxReps))}<small>reps</small></div>
        </div>
      {/if}
      <div class="stat card">
        <div class="label">Sessions</div>
        <div class="value">{count}</div>
        <div class="delta">last {relDay((cardio ? runs : all).at(-1)!.start)}</div>
      </div>
    </div>

    {#if !bodyweight && !cardio}
      <div class="section-title"><Trophy size={14} /> Rep records</div>
      <div class="card">
        <table class="list">
          <thead>
            <tr><th>Reps</th><th>Best lifted</th><th>Estimated</th></tr>
          </thead>
          <tbody>
            {#each maxes as m}
              <tr>
                <td class="num">{m.reps}RM</td>
                <td class="num">{m.weight ? `${fw(m.weight, u)} ${u}` : "–"}</td>
                <td class="num faint">{fw(Math.round(weightFor(bestE1, m.reps, f) * 2) / 2, u)} {u}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}

  {#if variants.length || sameMuscles.length}
    <div class="section-title"><Sparkles size={14} /> Similar exercises</div>
    <div class="sim-grid">
      {#if variants.length}
        <div class="card list">
          <div class="sim-head">Variants <span class="faint">same movement</span></div>
          {#each variants as s}
            <button class="tap" onclick={() => nav.push({ name: "exercise", id: s.ex.id })}>
              <div class="grow">
                <div class="name">{s.ex.name}</div>
                <div class="faint meta">{s.why}</div>
              </div>
              <ChevronRight size={16} class="faint" />
            </button>
          {/each}
        </div>
      {/if}
      {#if sameMuscles.length}
        <div class="card list">
          <div class="sim-head">Same muscles <span class="faint">different movement</span></div>
          {#each sameMuscles as s}
            <button class="tap" onclick={() => nav.push({ name: "exercise", id: s.ex.id })}>
              <div class="grow">
                <div class="name">{s.ex.name}</div>
                <div class="faint meta">{s.why}</div>
              </div>
              <ChevronRight size={16} class="faint" />
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#if all.length}
    <div class="section-title">Sessions</div>
    <div class="card list">
      {#each history as s (s.workoutId)}
        <button class="tap sess" onclick={() => nav.push({ name: "workout", id: s.workoutId })}>
          <div class="grow">
            <div class="row">
              <b class="grow">{date(s.start)}</b>
              {#if !bodyweight}<span class="faint num small">1RM {f1(s.e1rm, u)}</span>{/if}
            </div>
            <div class="sets num">
              {#each s.sets as set}
                <span class="set" class:top={set.weight === s.topWeight && set.reps === s.topReps}
                  >{set.weight ? `${fw(set.weight, u)}×${set.reps}` : `${set.reps}`}</span
                >
              {/each}
            </div>
          </div>
        </button>
      {/each}
      {#if all.length > 8 && !showAll}
        <button class="tap more" onclick={() => (showAll = true)}>Show all {all.length} sessions</button>
      {/if}
    </div>
  {/if}

  {#if runs.length}
    <div class="section-title">Sessions</div>
    <div class="card list">
      {#each runHistory as s (s.workoutId)}
        <button class="tap sess" onclick={() => nav.push({ name: "workout", id: s.workoutId })}>
          <div class="grow">
            <div class="row">
              <b class="grow">{date(s.start)}</b>
              {#if s.km}<span class="faint num small">{fdist(s.km, u)} {distU(u)}</span>{/if}
            </div>
            <div class="sets num">
              {#each s.sets as set}<span class="set">{cardioLine([set], u)}</span>{/each}
            </div>
          </div>
        </button>
      {/each}
      {#if runs.length > 8 && !showAll}
        <button class="tap more" onclick={() => (showAll = true)}>Show all {runs.length} sessions</button>
      {/if}
    </div>
  {/if}
</div>

{#if editing}
  <ExerciseForm exercise={ex} onclose={() => (editing = false)} />
{/if}

<style>
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: -6px 0 16px;
  }
  .chart-card {
    padding: 14px 14px 12px;
  }
  .controls {
    overflow-x: auto;
  }
  .headline {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 14px 2px 16px;
  }
  .big {
    font-size: 34px;
    font-weight: 700;
    letter-spacing: -0.03em;
    font-variant-numeric: proportional-nums;
  }
  .unit {
    color: var(--text-2);
    margin-left: 4px;
    font-weight: 550;
  }
  .delta {
    font-size: 13px;
    color: var(--text-3);
  }
  .ranges {
    margin-top: 12px;
  }
  .tiles {
    margin-top: 10px;
  }
  .sim-grid {
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  }
  .sim-head {
    padding: 12px 14px 4px;
    font-weight: 620;
    font-size: 13.5px;
    border: 0 !important;
  }
  .sim-head span {
    font-weight: 450;
    margin-left: 4px;
    font-size: 12.5px;
  }
  .name {
    font-weight: 560;
  }
  .meta {
    font-size: 12.5px;
    margin-top: 2px;
  }
  .small {
    font-size: 12.5px;
  }
  .sets {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 6px;
  }
  .set {
    font-size: 12.5px;
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--panel-2);
    color: var(--text-2);
  }
  .set.top {
    color: var(--accent-ink);
    background: var(--accent);
    font-weight: 600;
  }
  .more {
    justify-content: center;
    color: var(--accent);
    font-weight: 560;
  }
</style>
