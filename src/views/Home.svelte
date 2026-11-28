<script lang="ts">
  // Home, la pantalla principal: arriba lo importante (entrenamiento en curso, la semana en una
  // linea, la racha) y el peso del dia; debajo la rutina, dia por dia, editable en el lugar.
  import { Settings, Flame, Plus, Play, Check } from "@lucide/svelte";
  import DayEditor from "../components/DayEditor.svelte";
  import { app } from "../lib/store.svelte";
  import { fw, fwIn, toKg, unit } from "../lib/actions.svelte";
  import { clock, compact, dayKey, parseNum, weekStart } from "../lib/format";
  import { summary, weekStreak } from "../lib/stats";
  import { addDay, begin, lastDone, logBody, nextDayId } from "../lib/routines.svelte";
  import { nav } from "../lib/nav.svelte";
  import { downloadUpdate, installUpdate, update } from "../lib/updater.svelte";

  const wks = $derived(app.data.workouts);
  const thisWeek = weekStart(Date.now());

  const week = $derived.by(() =>
    wks
      .filter((w) => w.start >= thisWeek)
      .reduce(
        (a, w) => {
          const x = summary(w);
          return { n: a.n + 1, sets: a.sets + x.sets, volume: a.volume + x.volume };
        },
        { n: 0, sets: 0, volume: 0 },
      ),
  );
  const streak = $derived(weekStreak(wks));

  // Peso del dia: el campo arranca con el de hoy (o vacio, con el ultimo de fondo).
  const today = dayKey(Date.now());
  const todayEntry = $derived(app.data.body.find((b) => b.date === today));
  const lastBody = $derived([...app.data.body].sort((a, b) => b.date.localeCompare(a.date))[0]);
  // svelte-ignore state_referenced_locally
  let weight = $state(fwIn(app.data.body.find((b) => b.date === dayKey(Date.now()))?.weight) || "");
  function saveWeight() {
    const v = parseNum(String(weight));
    if (v && v > 0) logBody(toKg(v));
  }

  const done = $derived(lastDone());
  const next = $derived(nextDayId());

  let now = $state(Date.now());
  $effect(() => {
    if (!app.data.active) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
</script>

<div class="page">
  <div class="page-head">
    <div class="grow">
      <div class="sub">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
      <h1>GymTrack</h1>
    </div>
    <button class="icon-btn" aria-label="Settings" onclick={() => nav.push({ name: "settings" })}><Settings size={21} /></button>
  </div>

  {#if app.data.active}
    <button class="resume" onclick={() => nav.push({ name: "active" })}>
      <span class="dot"></span>
      <span class="grow"><b>{app.data.active.name}</b> <span class="faint num">· {clock((now - app.data.active.start) / 1000)}</span></span>
      <span class="btn sm primary">Resume</span>
    </button>
  {/if}

  {#if update.status === "available" || update.status === "downloading" || update.status === "ready"}
    <div class="update">
      <span class="grow">
        GymTrack {update.latest?.version}
        {#if update.status === "downloading"}<span class="faint">· {Math.round(update.progress * 100)}%</span>{/if}
      </span>
      {#if update.status === "available"}<button class="btn sm" onclick={downloadUpdate}>Update</button>
      {:else if update.status === "ready"}<button class="btn sm primary" onclick={installUpdate}>Install</button>{/if}
    </div>
  {/if}

  <div class="facts">
    <span><b class="num">{week.n}</b> workouts</span>
    <span><b class="num">{week.sets}</b> sets</span>
    <span><b class="num">{compact(+fw(week.volume) || 0)}</b> {unit()}</span>
    <span class="streak"><Flame size={14} /> <b class="num">{streak}</b> wk</span>
    <span class="faint">this week</span>
  </div>

  <form
    class="weight"
    onsubmit={(e) => {
      e.preventDefault();
      saveWeight();
    }}
  >
    <label for="bw">Body weight</label>
    <input
      id="bw"
      class="num"
      inputmode="decimal"
      enterkeyhint="done"
      autocomplete="off"
      placeholder={lastBody ? fwIn(lastBody.weight) : "0.0"}
      bind:value={weight}
    />
    <span class="faint">{unit()}</span>
    <button class="btn sm {todayEntry ? '' : 'primary'}" type="submit">
      {#if todayEntry}<Check size={14} /> Saved{:else}Save{/if}
    </button>
  </form>

  <div class="routine">
    {#each app.data.routines as day (day.id)}
      <DayEditor {day} next={day.id === next} done={done.get(day.id)} />
    {:else}
      <div class="empty">
        <h3>Build your routine</h3>
        <p>Add a day, name it and add its exercises. Everything is edited right here.</p>
      </div>
    {/each}
  </div>

  <div class="actions">
    <button class="btn" onclick={() => addDay()}><Plus size={16} /> Add day</button>
    <button class="btn ghost" onclick={() => begin()}><Play size={15} /> Empty workout</button>
  </div>
</div>

<style>
  .resume {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 12px;
    margin-bottom: 12px;
    text-align: left;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--accent) 10%, var(--panel));
    border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--line));
  }
  .dot {
    width: 9px;
    height: 9px;
    flex: none;
    border-radius: 50%;
    background: var(--accent);
    animation: breathe 1.6s ease-in-out infinite alternate;
  }
  @keyframes breathe {
    to {
      box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 10%, transparent);
    }
  }
  .update {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 12px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line);
    font-size: 14px;
    font-weight: 560;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    font-size: 13.5px;
    color: var(--text-2);
  }
  .facts b {
    color: var(--text);
    font-weight: 650;
  }
  .streak {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .streak :global(svg) {
    color: var(--warn);
  }
  .weight {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 14px 0 6px;
  }
  .weight label {
    flex: 1;
    font-size: 14px;
    font-weight: 560;
  }
  .weight input {
    width: 84px;
    text-align: center;
    font-weight: 650;
    font-size: 16px;
  }
  .routine {
    margin-top: 14px;
  }
  .actions {
    display: flex;
    gap: 8px;
    padding-top: 14px;
    border-top: 1px solid var(--line-strong);
  }
</style>
