<script lang="ts">
  // Los sets de un ejercicio como se anotan a mano: una columna por set, reps arriba y peso
  // abajo ("15 8 10 / 25 30 30 kg"). Cada set tiene su peso y sus reps. + suma un set igual al
  // ultimo y − saca el ultimo. Se usa en la rutina de Home y al editar el historial. En un
  // ejercicio de cardio las filas son minutos y velocidad ("30 / 10 km/h"). Los numeros van en
  // la unidad del ejercicio (la suya o la de Settings).
  import { Minus, Plus } from "@lucide/svelte";
  import { fsp, fwIn, speedU, toKg, toKmh } from "../lib/actions.svelte";
  import { parseNum } from "../lib/format";
  import type { PlanSet, Unit } from "../lib/types";

  let {
    sets,
    cardio = false,
    u,
    add,
    onchange,
  }: {
    sets: PlanSet[];
    /** Minutos y velocidad en vez de reps y peso. */
    cardio?: boolean;
    /** La unidad en que se anota (exUnit del ejercicio). */
    u: Unit;
    /** Agrega un set (el que llama sabe de que tipo). */
    add: () => void;
    /** Despues de cambiar un numero o la cantidad de sets. */
    onchange?: () => void;
  } = $props();

  type Field = "weight" | "reps" | "min" | "speed";
  const round1 = (v: number) => Math.round(v * 10) / 10;

  function set(i: number, field: Field, raw: string) {
    const v = parseNum(raw);
    const s = sets[i];
    if (v == null) s[field] = null;
    else if (field === "weight") s.weight = toKg(Math.max(0, v), u);
    else if (field === "reps") s.reps = Math.max(0, Math.round(v));
    else if (field === "min") s.min = Math.max(0, round1(v));
    else s.speed = toKmh(Math.max(0, v), u);
    onchange?.();
  }

  // Las dos filas: arriba lo que se cuenta (reps o minutos), abajo la carga (peso o velocidad).
  const rows = $derived<{ field: Field; label: string; mode: "numeric" | "decimal"; show: (s: PlanSet) => string }[]>(
    cardio
      ? [
          { field: "min", label: "Min", mode: "decimal", show: (s) => String(s.min ?? "") },
          { field: "speed", label: speedU(u), mode: "decimal", show: (s) => fsp(s.speed, u) },
        ]
      : [
          { field: "reps", label: "Reps", mode: "numeric", show: (s) => String(s.reps ?? "") },
          { field: "weight", label: u, mode: "decimal", show: (s) => fwIn(s.weight, u) },
        ],
  );
</script>

<div class="scroll">
  <div class="grid" class:cardio style="--n: {sets.length}">
    {#each rows as r}<span class="lab">{r.label}</span>{/each}
    {#each sets as s, i}
      {#each rows as r}
        <input
          class="num"
          inputmode={r.mode}
          enterkeyhint="next"
          autocomplete="off"
          aria-label="Set {i + 1} {r.label}"
          placeholder="–"
          value={r.show(s)}
          onchange={(e) => set(i, r.field, e.currentTarget.value)}
          onfocus={(e) => e.currentTarget.select()}
        />
      {/each}
    {/each}
    <button
      class="icon-btn"
      aria-label="Add set"
      onclick={() => {
        add();
        onchange?.();
      }}><Plus size={16} /></button
    >
    <button
      class="icon-btn"
      aria-label="Remove last set"
      disabled={sets.length <= 1}
      onclick={() => {
        sets.pop();
        onchange?.();
      }}><Minus size={16} /></button
    >
  </div>
</div>

<style>
  /* Con muchos sets la grilla se desliza de costado en vez de achicar los campos. */
  .scroll {
    overflow-x: auto;
    scrollbar-width: none;
  }
  .grid {
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: 36px 36px;
    grid-template-columns: 38px repeat(var(--n), 50px) 36px;
    gap: 5px 6px;
    align-items: center;
    width: max-content;
  }
  /* "km/h" no entra en 38 px. */
  .grid.cardio {
    grid-template-columns: 46px repeat(var(--n), 50px) 36px;
  }
  .lab {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-3);
  }
  input {
    height: 36px;
    padding: 0 2px;
    text-align: center;
    font-weight: 600;
    font-size: 15px;
    background: var(--panel-2);
    border-color: transparent;
  }
  input::placeholder {
    color: var(--text-3);
    font-weight: 500;
  }
  .icon-btn {
    width: 36px;
    height: 36px;
    color: var(--text-3);
  }
  .icon-btn:disabled {
    opacity: 0.3;
  }
</style>
