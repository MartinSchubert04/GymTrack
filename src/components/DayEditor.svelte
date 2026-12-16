<script lang="ts">
  // Un dia de la rutina en Home, que es tambien donde se anota lo que se hizo: cada ejercicio
  // con sus sets (reps y peso de cada uno, o minutos y velocidad si es cardio; lib/routines). Cambiar un numero anota el dia en el
  // historial con fecha de hoy; Log lo anota sin tocar nada (si se repitio todo igual). El
  // boton tachado marca un ejercicio como no hecho hoy: no entra al historial. El ⋮ de cada
  // ejercicio tiene reemplazar (con las recomendaciones), discos, historial, mover y sacar.
  // Mantener apretado el dia vibra y muestra las flechas para subirlo o bajarlo, el tacho para
  // borrarlo y el + para agregar ejercicios (el + tambien se ve con el dia vacio). Tocar el
  // nombre lo cambia.
  import { ArrowDown, ArrowUp, Calculator, Check, EllipsisVertical, Info, Plus, Repeat, Strikethrough, Trash2 } from "@lucide/svelte";
  import ExercisePicker from "./ExercisePicker.svelte";
  import EquipIcon from "./EquipIcon.svelte";
  import PlateCalc from "./PlateCalc.svelte";
  import SetGrid from "./SetGrid.svelte";
  import Sheet from "./Sheet.svelte";
  import { app } from "../lib/store.svelte";
  import { exUnit } from "../lib/actions.svelte";
  import { isCardio } from "../lib/library";
  import { tick } from "svelte";
  import { dayKey, relDay } from "../lib/format";
  import { logDay, loggedToday, move, moveDay, newItem, relog, skipped, unlog } from "../lib/routines.svelte";
  import { nav } from "../lib/nav.svelte";
  import { ask, toast } from "../lib/ui.svelte";
  import type { Routine } from "../lib/types";

  let { day, next, done, first, last }: { day: Routine; next: boolean; done?: number; first: boolean; last: boolean } = $props();

  let adding = $state(false);
  let swapping = $state<number | null>(null);
  let menu = $state<number | null>(null);
  let plates = $state<number | null | undefined>(undefined);

  const logged = $derived(loggedToday(day));

  function log() {
    logDay(day);
    if (loggedToday(day)) toast(`${day.name} logged for today`, "ok");
    else toast("Enter the reps first", "bad");
  }

  async function removeLog() {
    if (!(await ask({ title: "Remove today's log?", body: `${day.name} is taken out of History.`, confirm: "Remove", danger: true }))) return;
    unlog(day);
  }

  function toggleSkip(i: number) {
    const it = day.items[i];
    it.skip = skipped(it) ? undefined : dayKey(Date.now());
    relog(day);
  }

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
    if ((e.target as HTMLElement).closest("input")) return;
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
    if (armed && !(e.target as HTMLElement).closest(".trash, .add, .arrow")) armed = false;
  }
  $effect(() => {
    if (!armed) return;
    // Atras esconde el tacho (vuelve a como estaba).
    const release = nav.layer(() => (armed = false));
    const off = (e: Event) => {
      if (!(e.target as HTMLElement).closest(".trash, .add, .arrow")) armed = false;
    };
    const t = setTimeout(() => addEventListener("pointerdown", off), 0);
    return () => {
      clearTimeout(t);
      removeEventListener("pointerdown", off);
      release();
    };
  });

  // Al subir o bajar el dia, la pantalla lo sigue para que las flechas queden a mano.
  let head: HTMLElement;
  async function shift(d: -1 | 1) {
    moveDay(day, d);
    await tick();
    head.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  async function removeDay() {
    if (
      day.items.length &&
      !(await ask({ title: `Delete ${day.name}?`, body: "Past workouts of this day stay in History.", confirm: "Delete", danger: true }))
    )
      return;
    app.data.routines = app.data.routines.filter((r) => r.id !== day.id);
  }

  const menuItem = $derived(menu == null ? null : day.items[menu]);
  const menuEx = $derived(menuItem ? app.exercise(menuItem.exerciseId) : null);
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
  <header class="row" bind:this={head}>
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
          relog(day);
        }}
        onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    {:else}
      <button class="dname grow ellipsis" onclick={() => (editing = true)}>{day.name}</button>
    {/if}
    {#if armed}
      <button class="btn sm arrow pop-in" aria-label="Move {day.name} up" disabled={first} onclick={() => shift(-1)}><ArrowUp size={16} /></button>
      <button class="btn sm arrow pop-in" aria-label="Move {day.name} down" disabled={last} onclick={() => shift(1)}><ArrowDown size={16} /></button>
      <button class="btn sm trash pop-in" aria-label="Delete {day.name}" onclick={removeDay}><Trash2 size={16} /></button>
    {:else if logged}
      <button class="btn sm logged" onclick={removeLog}><Check size={14} strokeWidth={3} /> Logged</button>
    {:else}
      <button class="btn sm {next ? 'primary' : ''}" disabled={!day.items.length} onclick={log}>Log</button>
    {/if}
  </header>
  <div class="meta">
    {#if next && !logged}<span class="up">Up next</span> ·{/if}
    {day.items.length} exercise{day.items.length === 1 ? "" : "s"} · {done ? relDay(done) : "not done yet"}
  </div>

  {#each day.items as it, i (it.id)}
    {@const off = skipped(it)}
    <div class="ex" class:off>
      <div class="row">
        <EquipIcon equipment={app.exercise(it.exerciseId).equipment} />
        <button class="exname grow ellipsis" onclick={() => nav.push({ name: "exercise", id: it.exerciseId })}>
          {app.exercise(it.exerciseId).name}
        </button>
        <button
          class="icon-btn skip"
          class:on={off}
          aria-label={off ? "Mark as done today" : "Mark as not done today"}
          aria-pressed={off}
          onclick={() => toggleSkip(i)}><Strikethrough size={16} /></button
        >
        <button class="icon-btn" aria-label="Exercise options" onclick={() => (menu = i)}><EllipsisVertical size={17} /></button>
      </div>
      <div class="sets">
        <SetGrid
          sets={it.sets}
          cardio={isCardio(app.exercise(it.exerciseId))}
          u={exUnit(it.exerciseId)}
          add={() => it.sets.push({ ...(it.sets.at(-1) ?? { weight: null, reps: null }) })}
          onchange={() => logDay(day)}
        />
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

{#if menu != null && menuItem && menuEx}
  <Sheet title={menuEx.name} onclose={() => (menu = null)}>
    <div class="card list menu">
      <button
        class="tap"
        onclick={() => {
          swapping = menu;
          menu = null;
        }}><Repeat size={18} /> <span class="grow">Replace exercise</span><span class="faint">Variants first</span></button
      >
      {#if !isCardio(menuEx)}
        <button
          class="tap"
          onclick={() => {
            plates = Math.max(0, ...menuItem.sets.map((s) => s.weight ?? 0)) || null;
            menu = null;
          }}><Calculator size={18} /> <span class="grow">Plate calculator</span></button
        >
      {/if}
      <button
        class="tap"
        onclick={() => {
          const id = menuEx.id;
          menu = null;
          nav.push({ name: "exercise", id });
        }}><Info size={18} /> <span class="grow">History and charts</span></button
      >
      <button
        class="tap"
        disabled={menu === 0}
        onclick={() => {
          move(day.items, menu!, -1);
          menu = null;
          relog(day);
        }}><ArrowUp size={18} /> <span class="grow">Move up</span></button
      >
      <button
        class="tap"
        disabled={menu === day.items.length - 1}
        onclick={() => {
          move(day.items, menu!, 1);
          menu = null;
          relog(day);
        }}><ArrowDown size={18} /> <span class="grow">Move down</span></button
      >
      <button
        class="tap danger"
        onclick={() => {
          day.items.splice(menu!, 1);
          menu = null;
          relog(day);
        }}><Trash2 size={18} /> <span class="grow">Remove from {day.name}</span></button
      >
    </div>
  </Sheet>
{/if}

{#if swapping != null}
  <ExercisePicker
    title="Replace exercise"
    single
    similarTo={app.exercise(day.items[swapping].exerciseId)}
    onpick={(ids) => {
      day.items[swapping!] = newItem(ids[0]);
      swapping = null;
      relog(day);
    }}
    onclose={() => (swapping = null)}
  />
{/if}

{#if plates !== undefined}
  <PlateCalc kg={plates} onclose={() => (plates = undefined)} />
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
  /* Mantener apretado: el dia tiembla un poco y las flechas y el tacho reemplazan a Log. */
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
  .arrow {
    width: 40px;
    height: 36px;
    padding: 0;
  }
  .arrow:disabled {
    opacity: 0.35;
  }
  .trash {
    color: #fff;
    background: var(--danger);
    border-color: transparent;
    width: 44px;
    height: 36px;
    padding: 0;
  }
  .logged {
    color: var(--ok);
    border-color: color-mix(in srgb, var(--ok) 45%, var(--line));
    background: color-mix(in srgb, var(--ok) 10%, transparent);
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
    width: 36px;
    height: 36px;
    color: var(--text-3);
  }
  .sets {
    margin-top: 4px;
  }
  /* No hecho hoy: tachado y apagado, como en la nota. */
  .off .exname {
    text-decoration: line-through;
    color: var(--text-3);
  }
  .off .sets {
    opacity: 0.4;
  }
  .skip.on {
    color: var(--warn);
    background: color-mix(in srgb, var(--warn) 14%, transparent);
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
