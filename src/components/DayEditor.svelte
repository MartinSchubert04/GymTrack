<script lang="ts">
  // Un dia de la rutina, editable en el lugar (en Home, sin entrar a otra pantalla): nombre
  // (tocarlo para cambiarlo), ejercicios con sets, rango de reps, RIR y descanso, agregar (+),
  // reemplazar (con las recomendaciones), mover y borrar. Start empieza el entrenamiento de ese
  // dia. Mantener apretado el dia vibra y muestra el tacho para borrarlo y el + para agregar
  // ejercicios (el + tambien se ve con el dia vacio).
  import { ArrowDown, ArrowUp, Play, Plus, Repeat, Trash2 } from "@lucide/svelte";
  import ExercisePicker from "./ExercisePicker.svelte";
  import EquipIcon from "./EquipIcon.svelte";
  import { app } from "../lib/store.svelte";
  import { clock, relDay } from "../lib/format";
  import { begin, move, newItem } from "../lib/routines.svelte";
  import { nav } from "../lib/nav.svelte";
  import { ask } from "../lib/ui.svelte";
  import type { Routine } from "../lib/types";

  let { day, next, done }: { day: Routine; next: boolean; done?: number } = $props();

  let adding = $state(false);
  let swapping = $state<number | null>(null);

  const RESTS = [45, 60, 75, 90, 120, 150, 180, 210, 240, 300];
  const int = (v: string, min = 0) => Math.max(min, Math.round(+v || 0));

  // ---- nombre: texto que se vuelve campo al tocarlo ----
  let editing = $state(false);
  function focusOnMount(el: HTMLInputElement) {
    el.focus();
    el.select();
  }

  // ---- mantener apretado: vibra y aparece el tacho ----
  let armed = $state(false);
  let hold: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number } | null = null;
  let swallowClick = false;
  function down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest("input, select")) return;
    start = { x: e.clientX, y: e.clientY };
    clearTimeout(hold);
    hold = setTimeout(() => {
      armed = true;
      swallowClick = true;
      navigator.vibrate?.(40);
    }, 550);
  }
  function moved(e: PointerEvent) {
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold();
  }
  function cancelHold() {
    clearTimeout(hold);
    start = null;
  }
  // El toque que termina el "mantener" no abre nada; cualquier otro toque fuera del tacho lo esconde.
  function click(e: MouseEvent) {
    if (swallowClick) {
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (armed && !(e.target as HTMLElement).closest(".trash, .add")) armed = false;
  }
  $effect(() => {
    if (!armed) return;
    // Atras esconde el tacho (vuelve a como estaba).
    const release = nav.layer(() => (armed = false));
    const off = (e: Event) => {
      if (!(e.target as HTMLElement).closest(".trash, .add")) armed = false;
    };
    const t = setTimeout(() => addEventListener("pointerdown", off), 0);
    return () => {
      clearTimeout(t);
      removeEventListener("pointerdown", off);
      release();
    };
  });

  async function removeDay() {
    if (
      day.items.length &&
      !(await ask({ title: `Delete ${day.name}?`, body: "Past workouts of this day stay in History.", confirm: "Delete", danger: true }))
    )
      return;
    app.data.routines = app.data.routines.filter((r) => r.id !== day.id);
  }
</script>

<section
  class="day"
  role="presentation"
  class:armed
  onpointerdown={down}
  onpointermove={moved}
  onpointerup={cancelHold}
  onpointercancel={cancelHold}
  onclickcapture={click}
  oncontextmenu={(e) => e.preventDefault()}
>
  <header class="row">
    {#if editing}
      <input
        class="dname grow"
        bind:value={day.name}
        aria-label="Day name"
        enterkeyhint="done"
        use:focusOnMount
        onblur={() => {
          day.name = day.name.trim() || "Day";
          editing = false;
        }}
        onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    {:else}
      <button class="dname grow ellipsis" onclick={() => (editing = true)}>{day.name}</button>
    {/if}
    {#if armed}
      <button class="btn sm trash pop-in" aria-label="Delete {day.name}" onclick={removeDay}><Trash2 size={16} /></button>
    {:else}
      <button class="btn sm {next ? 'primary' : ''}" disabled={!day.items.length} onclick={() => begin(day)}>
        <Play size={14} /> Start
      </button>
    {/if}
  </header>
  <div class="meta">
    {#if next}<span class="up">Up next</span> ·{/if}
    {day.items.length} exercise{day.items.length === 1 ? "" : "s"} · {done ? relDay(done) : "not done yet"}
  </div>

  {#each day.items as it, i (it.id)}
    <div class="ex">
      <div class="row">
        <EquipIcon equipment={app.exercise(it.exerciseId).equipment} />
        <button class="exname grow ellipsis" onclick={() => nav.push({ name: "exercise", id: it.exerciseId })}>
          {app.exercise(it.exerciseId).name}
        </button>
        <button class="icon-btn" aria-label="Replace" onclick={() => (swapping = i)}><Repeat size={15} /></button>
        <button class="icon-btn" aria-label="Move up" disabled={i === 0} onclick={() => move(day.items, i, -1)}><ArrowUp size={15} /></button>
        <button class="icon-btn" aria-label="Move down" disabled={i === day.items.length - 1} onclick={() => move(day.items, i, 1)}
          ><ArrowDown size={15} /></button
        >
        <button class="icon-btn del" aria-label="Remove" onclick={() => day.items.splice(i, 1)}><Trash2 size={15} /></button>
      </div>
      <div class="params">
        <label>
          <span>Sets</span>
          <input class="num" inputmode="numeric" value={it.sets} onchange={(e) => (it.sets = int(e.currentTarget.value, 1))} />
        </label>
        <label>
          <span>Reps</span>
          <div class="range">
            <input class="num" inputmode="numeric" value={it.repMin} onchange={(e) => (it.repMin = int(e.currentTarget.value, 1))} />
            <i>–</i>
            <input
              class="num"
              inputmode="numeric"
              value={it.repMax}
              onchange={(e) => (it.repMax = Math.max(it.repMin, int(e.currentTarget.value, 1)))}
            />
          </div>
        </label>
        <label>
          <span>RIR</span>
          <input
            class="num"
            inputmode="numeric"
            placeholder="–"
            value={it.rir ?? ""}
            onchange={(e) => (it.rir = e.currentTarget.value === "" ? null : int(e.currentTarget.value))}
          />
        </label>
        <label>
          <span>Rest</span>
          <select bind:value={it.rest}>
            {#each RESTS as s}<option value={s}>{clock(s)}</option>{/each}
          </select>
        </label>
      </div>
    </div>
  {/each}

  <!-- El + sale al mantener apretado el dia, junto con el tacho (o siempre si el dia esta vacio). -->
  {#if armed || !day.items.length}
    <div class="foot">
      <button
        class="icon-btn add pop-in"
        aria-label="Add exercise"
        onclick={() => {
          armed = false;
          adding = true;
        }}><Plus size={20} /></button
      >
    </div>
  {/if}
</section>

{#if adding}
  <ExercisePicker
    similarTo={day.items.length ? app.exercise(day.items.at(-1)!.exerciseId) : undefined}
    onpick={(ids) => {
      for (const id of ids) day.items.push(newItem(id));
      adding = false;
    }}
    onclose={() => (adding = false)}
  />
{/if}
{#if swapping != null}
  <ExercisePicker
    title="Replace exercise"
    single
    similarTo={app.exercise(day.items[swapping].exerciseId)}
    onpick={(ids) => {
      day.items[swapping!].exerciseId = ids[0];
      swapping = null;
    }}
    onclose={() => (swapping = null)}
  />
{/if}

<style>
  /* Separacion entre dias bien marcada: es lo que se busca de un vistazo. */
  .day {
    padding: 20px 0 12px;
    margin-top: 6px;
    border-top: 3px solid color-mix(in srgb, var(--text) 35%, transparent);
  }
  .day {
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .dname {
    font-size: 20px;
    font-weight: 680;
    letter-spacing: -0.02em;
    height: 40px;
    padding: 0;
    text-align: left;
    background: none;
    border: 0;
    min-width: 0;
  }
  input.dname {
    user-select: text;
    -webkit-user-select: text;
    border-radius: 0;
    border-bottom: 1px solid var(--line-strong);
  }
  /* Mantener apretado: el dia tiembla un poco y el tacho reemplaza a Start. */
  .armed header {
    animation: wiggle 0.3s ease;
  }
  @keyframes wiggle {
    25% {
      transform: translateX(-3px);
    }
    75% {
      transform: translateX(3px);
    }
  }
  .trash {
    color: #fff;
    background: var(--danger);
    border-color: transparent;
    width: 44px;
    padding: 0;
  }
  .meta {
    font-size: 12.5px;
    color: var(--text-3);
    margin: 2px 0 8px;
  }
  .up {
    color: var(--accent);
    font-weight: 600;
  }
  .ex {
    padding: 10px 0;
    border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
  }
  .ex .row {
    gap: 2px;
  }
  .ex .row > :global(.eq) {
    margin-right: 6px;
  }
  .exname {
    text-align: left;
    font-weight: 580;
    font-size: 15px;
    padding: 6px 0;
    min-width: 0;
  }
  .icon-btn {
    width: 32px;
    height: 32px;
    color: var(--text-3);
  }
  .icon-btn:disabled {
    opacity: 0.3;
  }
  .del:hover {
    color: var(--danger);
  }
  .params {
    display: grid;
    grid-template-columns: 52px 1.4fr 52px 1.1fr;
    gap: 8px;
    margin-top: 4px;
  }
  .params label {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .params label > span {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-3);
  }
  .params input,
  .params select {
    height: 36px;
    font-size: 14px;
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
  .range i {
    font-style: normal;
    color: var(--text-3);
  }
  .foot {
    margin-top: 6px;
  }
  .add {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    color: var(--accent);
  }
</style>
