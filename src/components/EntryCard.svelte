<script lang="ts">
  // Un ejercicio dentro del entrenamiento: tabla de sets con la columna Previous (lo que se
  // hizo la ultima vez), sugerencia de carga, records y descanso al marcar un set.
  // Deslizar un set a la izquierda lo borra.
  import { Check, EllipsisVertical, Plus, TrendingUp, Trophy, StickyNote } from "@lucide/svelte";
  import { app } from "../lib/store.svelte";
  import { fw, fwIn, newSet, toKg, unit } from "../lib/actions.svelte";
  import { clock, parseNum } from "../lib/format";
  import { previous, prOf, suggest, type Best } from "../lib/stats";
  import EquipIcon from "./EquipIcon.svelte";
  import { rest, toast, expand } from "../lib/ui.svelte";
  import { nav } from "../lib/nav.svelte";
  import type { Entry, SetKind, Workout } from "../lib/types";

  let {
    entry,
    workout,
    live,
    best,
    onmenu,
  }: {
    entry: Entry;
    workout: Workout;
    live: boolean;
    best: Best | undefined;
    onmenu: () => void;
  } = $props();

  const s = $derived(app.data.settings);
  const ex = $derived(app.exercise(entry.exerciseId));
  const prev = $derived(previous(app.data.workouts, entry.exerciseId, workout.start));
  const sug = $derived(suggest(ex, prev, entry.target, s, toKg, fw));
  /**
   * Set de la vez pasada que corresponde a cada fila: calentamientos con calentamientos y sets
   * de trabajo con sets de trabajo, en orden (el primer set de trabajo de hoy contra el primero
   * de la vez pasada, aunque antes hubiera un calentamiento).
   */
  const prevFor = $derived.by(() => {
    const done = (prev?.sets ?? []).filter((x) => x.done);
    const warm = done.filter((x) => x.kind === "warmup");
    const work = done.filter((x) => x.kind !== "warmup");
    let w = 0,
      n = 0;
    return entry.sets.map((x) => (x.kind === "warmup" ? warm[w++] : work[n++]));
  });

  /** Lo que se muestra de fondo en cada campo vacio: sugerencia o lo de la vez pasada. */
  function hint(i: number): { weight: number | null; reps: number | null } {
    const set = entry.sets[i];
    const p = prevFor[i];
    if (set.kind !== "warmup" && sug) return { weight: sug.weight, reps: sug.reps };
    return { weight: p?.weight ?? null, reps: p?.reps ?? null };
  }

  const KINDS: SetKind[] = ["normal", "warmup", "drop", "failure"];
  function cycle(i: number) {
    const set = entry.sets[i];
    set.kind = KINDS[(KINDS.indexOf(set.kind) + 1) % KINDS.length];
  }

  // Numero de set sin contar calentamientos: W, 1, 2, D, 3...
  const labels = $derived.by(() => {
    let n = 0;
    return entry.sets.map((x) => (x.kind === "warmup" ? "W" : x.kind === "drop" ? "D" : x.kind === "failure" ? "F" : String(++n)));
  });

  function setNum(i: number, field: "weight" | "reps" | "rir", raw: string) {
    const v = parseNum(raw);
    const set = entry.sets[i];
    if (field === "weight") set.weight = v == null ? null : toKg(v);
    else set[field] = v == null ? null : Math.max(0, Math.round(v));
  }

  function toggle(i: number) {
    const set = entry.sets[i];
    if (set.done) {
      set.done = false;
      return;
    }
    const h = hint(i);
    if (set.weight == null) set.weight = h.weight ?? (ex.equipment === "bodyweight" ? 0 : null);
    if (set.reps == null) set.reps = h.reps;
    if (set.reps == null || set.reps <= 0) {
      toast("Enter the reps first", "bad");
      return;
    }
    if (set.weight == null) set.weight = 0;
    if (set.rir == null && set.kind !== "warmup") set.rir = entry.target?.rir ?? null;
    set.done = true;
    navigator.vibrate?.(15);
    const pr = prOf(set, best, s.formula);
    if (pr) {
      toast(
        pr === "reps" ? `New PR: ${ex.name} · ${set.reps} reps` : `New PR: ${ex.name} · ${fw(set.weight)} ${unit()} × ${set.reps}`,
        "pr",
        3500,
      );
      if (s.vibrate) navigator.vibrate?.([40, 60, 40, 60, 120]);
    }
    if (live) {
      const next = entry.sets.findIndex((x, j) => j > i && !x.done);
      const label = next >= 0 ? `Next: ${ex.name}, set ${labels[next]}` : "Exercise done";
      rest.vibrate = s.vibrate;
      rest.start(set.kind === "warmup" ? 60 : (entry.target?.rest ?? s.restDefault), label);
    }
  }

  function addSet() {
    const last = entry.sets.at(-1);
    entry.sets.push(newSet({ weight: last?.weight ?? null, reps: last?.reps ?? null, kind: "normal" }));
  }

  function applySuggestion() {
    if (!sug) return;
    for (const set of entry.sets) {
      if (set.done || set.kind === "warmup") continue;
      set.weight = sug.weight;
      set.reps = sug.reps;
    }
  }

  // ---- deslizar para borrar ----
  let drag = $state<{ i: number; x0: number; y0: number; dx: number; locked: boolean | null } | null>(null);
  function down(e: PointerEvent, i: number) {
    if ((e.target as HTMLElement).closest("input")) return;
    drag = { i, x0: e.clientX, y0: e.clientY, dx: 0, locked: null };
  }
  function move(e: PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - drag.x0,
      dy = e.clientY - drag.y0;
    if (drag.locked === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) drag.locked = Math.abs(dx) > Math.abs(dy);
    if (drag.locked) drag.dx = Math.min(0, dx);
  }
  function up() {
    if (drag && drag.dx < -90) {
      entry.sets.splice(drag.i, 1);
      navigator.vibrate?.(20);
    }
    drag = null;
  }

  let noteOpen = $state(false);
  // svelte-ignore state_referenced_locally
  if (entry.note) noteOpen = true;
</script>

<svelte:window onpointermove={move} onpointerup={up} onpointercancel={() => (drag = null)} />

<section class="entry card">
  <header class="row">
    <EquipIcon equipment={ex.equipment} />
    <button class="title grow" onclick={() => nav.push({ name: "exercise", id: ex.id })}>
      <span class="ellipsis">{ex.name}</span>
    </button>
    {#if !noteOpen}
      <button class="icon-btn" aria-label="Add note" onclick={() => (noteOpen = true)}><StickyNote size={17} /></button>
    {/if}
    <button class="icon-btn" aria-label="Exercise options" onclick={onmenu}><EllipsisVertical size={18} /></button>
  </header>

  {#if entry.target}
    <div class="target faint">
      {entry.sets.filter((x) => x.kind !== "warmup").length} × {entry.target.repMin}–{entry.target.repMax} reps
      {#if entry.target.rir != null}· RIR {entry.target.rir}{/if}
      · Rest {clock(entry.target.rest)}
    </div>
  {/if}

  {#if sug && entry.sets.some((x) => !x.done)}
    <button class="sug" onclick={applySuggestion}>
      <TrendingUp size={15} />
      <span class="grow">
        <b class="num">{sug.weight ? `${fw(sug.weight)} ${unit()} × ${sug.reps}` : `${sug.reps} reps`}</b>
        <span class="why">{sug.why}</span>
      </span>
      <span class="apply">Apply</span>
    </button>
  {/if}

  {#if noteOpen}
    <textarea class="note" rows="1" placeholder="Note (seat height, grip, how it felt)" bind:value={entry.note} transition:expand
    ></textarea>
  {/if}

  <div class="sets">
    <div class="srow head">
      <span>Set</span>
      <span>Previous</span>
      <span>{unit()}</span>
      <span>Reps</span>
      <span>RIR</span>
      <span class="c"><Check size={14} /></span>
    </div>
    {#each entry.sets as set, i (set.id)}
      {@const h = hint(i)}
      {@const p = prevFor[i]}
      {@const pr = set.done ? prOf(set, best, s.formula) : null}
      <div class="swipe" class:armed={drag?.i === i && drag.dx < -90}>
        <div class="del" aria-hidden="true">Delete</div>
        <div
          class="srow"
          class:done={set.done}
          class:warm={set.kind === "warmup"}
          role="row"
          tabindex="-1"
          style={drag?.i === i ? `transform: translateX(${drag.dx}px); transition: none` : ""}
          onpointerdown={(e) => down(e, i)}
        >
          <button class="kind k-{set.kind}" onclick={() => cycle(i)} aria-label="Set type: {set.kind}">
            {labels[i]}
          </button>
          <button
            class="prev num"
            disabled={!p}
            onclick={() => {
              if (!p || set.done) return;
              set.weight = p.weight;
              set.reps = p.reps;
            }}
          >
            {#if p}{p.weight ? `${fw(p.weight)} × ${p.reps}` : `${p.reps} reps`}{:else}—{/if}
          </button>
          <input
            class="num"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            enterkeyhint="next"
            placeholder={h.weight != null ? fwIn(h.weight) : unit()}
            value={fwIn(set.weight)}
            onchange={(e) => setNum(i, "weight", e.currentTarget.value)}
            onfocus={(e) => e.currentTarget.select()}
          />
          <input
            class="num"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            enterkeyhint="next"
            placeholder={h.reps != null ? String(h.reps) : "0"}
            value={set.reps ?? ""}
            onchange={(e) => setNum(i, "reps", e.currentTarget.value)}
            onfocus={(e) => e.currentTarget.select()}
          />
          <input
            class="num rir"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            enterkeyhint="done"
            placeholder={entry.target?.rir != null && set.kind !== "warmup" ? String(entry.target.rir) : "–"}
            value={set.rir ?? ""}
            onchange={(e) => setNum(i, "rir", e.currentTarget.value)}
            onfocus={(e) => e.currentTarget.select()}
          />
          <button class="tick" class:on={set.done} aria-label={set.done ? "Mark not done" : "Mark done"} onclick={() => toggle(i)}>
            {#if pr}<Trophy size={15} />{:else}<Check size={16} strokeWidth={3} />{/if}
          </button>
        </div>
      </div>
    {/each}
  </div>

  <button class="add" onclick={addSet}><Plus size={16} /> Add set</button>
</section>

<style>
  .entry {
    padding: 10px 6px 6px;
  }
  header {
    padding: 0 4px 0 10px;
    gap: 8px;
  }
  .title {
    text-align: left;
    font-size: 16px;
    font-weight: 640;
    color: var(--accent);
    min-width: 0;
    display: flex;
    padding: 6px 0;
  }
  .target {
    font-size: 12.5px;
    padding: 0 10px 6px;
  }
  .sug {
    display: flex;
    align-items: center;
    gap: 9px;
    width: calc(100% - 12px);
    margin: 2px 6px 8px;
    padding: 9px 11px;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--accent) 9%, transparent);
    border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
    text-align: left;
    color: var(--accent);
  }
  .sug .grow {
    display: flex;
    flex-direction: column;
    gap: 1px;
    color: var(--text);
  }
  .sug b {
    font-size: 14px;
  }
  .why {
    font-size: 12px;
    color: var(--text-2);
  }
  .apply {
    font-size: 12.5px;
    font-weight: 650;
  }
  .note {
    margin: 0 6px 8px;
    width: calc(100% - 12px);
    min-height: 40px;
    font-size: 13.5px;
  }
  .sets {
    display: flex;
    flex-direction: column;
  }
  .srow {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) 64px 52px 42px 44px;
    gap: 6px;
    align-items: center;
    padding: 4px 6px;
    border-radius: var(--radius-sm);
    background: var(--panel);
    position: relative;
    /* El deslizamiento horizontal es de la app (borrar el set); el vertical sigue siendo scroll. */
    touch-action: pan-y;
    transition: background 0.2s, transform 0.2s;
  }
  :global([data-theme="haze"]) .srow,
  :global([data-theme="warp"]) .srow {
    background: color-mix(in srgb, var(--bg) 85%, transparent);
  }
  .srow.head {
    font-size: 11px;
    font-weight: 650;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-3);
    padding-top: 2px;
    padding-bottom: 2px;
    background: none !important;
  }
  .srow.head span {
    text-align: center;
  }
  .srow.head span:nth-child(2) {
    text-align: left;
  }
  .c {
    display: grid;
    place-items: center;
  }
  .srow.done {
    background: color-mix(in srgb, var(--ok) 11%, var(--panel));
  }
  .swipe {
    position: relative;
    border-radius: var(--radius-sm);
    overflow: hidden;
  }
  .del {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-right: 18px;
    background: color-mix(in srgb, var(--danger) 40%, transparent);
    color: var(--text);
    font-weight: 600;
    font-size: 13px;
  }
  .armed .del {
    background: var(--danger);
    color: #fff;
  }
  .kind {
    height: 30px;
    border-radius: 7px;
    font-weight: 650;
    font-size: 13.5px;
    background: var(--panel-2);
  }
  .k-warmup {
    color: var(--warn);
  }
  .k-drop {
    color: var(--accent);
  }
  .k-failure {
    color: var(--danger);
  }
  .prev {
    text-align: left;
    color: var(--text-3);
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    height: 36px;
  }
  .srow input {
    height: 36px;
    padding: 0 4px;
    text-align: center;
    font-weight: 600;
    font-size: 15px;
    background: var(--panel-2);
    border-color: transparent;
  }
  .srow input::placeholder {
    color: var(--text-3);
    font-weight: 500;
  }
  .srow.done input {
    background: transparent;
  }
  .rir {
    font-size: 14px !important;
  }
  .tick {
    height: 34px;
    width: 40px;
    justify-self: center;
    border-radius: 8px;
    display: grid;
    place-items: center;
    background: var(--panel-2);
    color: var(--text-3);
    transition: background 0.18s, color 0.18s, transform 0.12s;
  }
  .tick:active {
    transform: scale(0.88);
  }
  .tick.on {
    background: var(--ok);
    color: var(--accent-ink);
    animation: pop-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  :global([data-theme="paper"]) .tick.on {
    color: #fff;
  }
  .add {
    width: 100%;
    margin-top: 6px;
    height: 38px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-radius: var(--radius-sm);
    color: var(--text-2);
    font-weight: 560;
    font-size: 13.5px;
    background: var(--panel-2);
  }
  .add:active {
    background: var(--hover);
  }
  @media (max-width: 380px) {
    .srow {
      grid-template-columns: 30px minmax(0, 1fr) 58px 46px 38px 40px;
      gap: 4px;
    }
  }
</style>
