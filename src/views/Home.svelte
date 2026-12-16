<script lang="ts">
  // Home, la pantalla principal: arriba la semana en una linea (con la racha) y el peso del
  // dia; debajo la rutina, dia por dia, donde tambien se anota lo que se hizo. Arriba del primer
  // dia va el nombre de la rutina (tocarlo lo cambia) y el ⋮ para pasar a otra rutina guardada.
  import { Flame, Plus, Check, EllipsisVertical, ListPlus, ListChecks } from "@lucide/svelte";
  import DayEditor from "../components/DayEditor.svelte";
  import GearMenu from "../components/GearMenu.svelte";
  import Sheet from "../components/Sheet.svelte";
  import { nav } from "../lib/nav.svelte";
  import { app } from "../lib/store.svelte";
  import { fw, fwIn, toKg, unit } from "../lib/actions.svelte";
  import { compact, dayKey, parseNum, weekStart } from "../lib/format";
  import { summary, weekStreak } from "../lib/stats";
  import { addDay, days, lastDone, logBody, newProgram, nextDayId, programs, renameProgram } from "../lib/routines.svelte";

  const wks = $derived(app.data.workouts);
  const thisWeek = weekStart(Date.now());

  const week = $derived.by(() =>
    wks
      .filter((w) => w.start >= thisWeek)
      .reduce(
        (a, w) => {
          const x = summary(w);
          return { n: a.n + 1, sets: a.sets + x.sets, volume: a.volume + x.volume, minutes: a.minutes + x.minutes };
        },
        { n: 0, sets: 0, volume: 0, minutes: 0 },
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
  const list = $derived(days());

  // ---- nombre de la rutina: texto que se vuelve campo al tocarlo ----
  let naming = $state(false);
  let name = $state("");
  function focusOnMount(el: HTMLInputElement) {
    el.focus();
    el.select();
  }
  function rename() {
    if (renameProgram(app.data.program, name)) naming = false;
  }

  let picking = $state(false);
</script>

<div class="page">
  <div class="page-head">
    <div class="grow">
      <div class="sub">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
      <h1>GymTrack</h1>
    </div>
    <GearMenu />
  </div>

  <div class="facts">
    <span><b class="num">{week.n}</b> workouts</span>
    <span><b class="num">{week.sets}</b> sets</span>
    <span><b class="num">{compact(+fw(week.volume) || 0)}</b> {unit()}</span>
    {#if week.minutes}<span><b class="num">{Math.round(week.minutes)}</b> min cardio</span>{/if}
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

  <div class="prog row">
    {#if naming}
      <input
        class="pname grow"
        bind:value={name}
        aria-label="Routine name"
        enterkeyhint="done"
        use:focusOnMount
        onblur={rename}
        onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    {:else}
      <button
        class="pname grow ellipsis"
        onclick={() => {
          name = app.data.program;
          naming = true;
        }}>{app.data.program}</button
      >
    {/if}
    <button class="icon-btn" aria-label="Change routine" onclick={() => (picking = true)}><EllipsisVertical size={19} /></button>
  </div>

  <div class="routine">
    {#each list as day, i (day.id)}
      <DayEditor {day} next={day.id === next} done={done.get(day.id)} first={i === 0} last={i === list.length - 1} />
    {:else}
      <div class="empty">
        <h3>Build your routine</h3>
        <p>Add a day, name it and add its exercises with their reps and weights. Changing a number logs the day for today.</p>
      </div>
    {/each}
  </div>

  <div class="actions">
    <button class="btn" onclick={() => addDay()}><Plus size={16} /> Add day</button>
  </div>
</div>

{#if picking}
  <Sheet title="Routines" onclose={() => (picking = false)}>
    <div class="card list menu">
      {#each programs() as p (p.name)}
        <button
          class="tap"
          onclick={() => {
            app.data.program = p.name;
            nav.back();
          }}
        >
          <span class="grow ellipsis">{p.name}</span>
          <span class="faint">{p.days.length} day{p.days.length === 1 ? "" : "s"}</span>
          {#if p.name === app.data.program}<Check size={18} class="on" />{/if}
        </button>
      {/each}
    </div>
    <div class="card list menu more">
      <button
        class="tap"
        onclick={() => {
          newProgram();
          nav.back();
        }}><ListPlus size={18} /> <span class="grow">New routine</span></button
      >
      <button
        class="tap"
        onclick={() => {
          picking = false;
          nav.push({ name: "routines" });
        }}><ListChecks size={18} /> <span class="grow">Manage routines</span><span class="faint">Copy, delete</span></button
      >
    </div>
  </Sheet>
{/if}

<style>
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
  .prog {
    margin-top: 18px;
    gap: 4px;
  }
  .pname {
    font-size: 13px;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-2);
    height: 36px;
    padding: 0;
    text-align: left;
    background: none;
    border: 0;
    min-width: 0;
  }
  input.pname {
    border-radius: 0;
    border-bottom: 1px solid var(--line-strong);
    color: var(--text);
  }
  .prog .icon-btn {
    width: 36px;
    height: 36px;
    margin-right: -8px;
    color: var(--text-3);
  }
  .menu :global(svg.on) {
    color: var(--accent);
  }
  .more {
    margin-top: 12px;
  }
  .actions {
    display: flex;
    gap: 8px;
    padding-top: 14px;
    border-top: 1px solid var(--line-strong);
  }
</style>
