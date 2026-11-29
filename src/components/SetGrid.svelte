<script lang="ts">
  // Los sets de un ejercicio como se anotan a mano: una columna por set, reps arriba y peso
  // abajo ("15 8 10 / 25 30 30 kg"). Cada set tiene su peso y sus reps. + suma un set igual al
  // ultimo y − saca el ultimo. Se usa en la rutina de Home y al editar el historial.
  import { Minus, Plus } from "@lucide/svelte";
  import { fwIn, toKg, unit } from "../lib/actions.svelte";
  import { parseNum } from "../lib/format";

  let {
    sets,
    add,
    onchange,
  }: {
    sets: { weight: number | null; reps: number | null }[];
    /** Agrega un set (el que llama sabe de que tipo). */
    add: () => void;
    /** Despues de cambiar un numero o la cantidad de sets. */
    onchange?: () => void;
  } = $props();

  function set(i: number, field: "weight" | "reps", raw: string) {
    const v = parseNum(raw);
    if (field === "weight") sets[i].weight = v == null ? null : toKg(Math.max(0, v));
    else sets[i].reps = v == null ? null : Math.max(0, Math.round(v));
    onchange?.();
  }
</script>

<div class="scroll">
  <div class="grid" style="--n: {sets.length}">
    <span class="lab">Reps</span>
    <span class="lab">{unit()}</span>
    {#each sets as s, i}
      <input
        class="num"
        inputmode="numeric"
        enterkeyhint="next"
        autocomplete="off"
        aria-label="Set {i + 1} reps"
        placeholder="–"
        value={s.reps ?? ""}
        onchange={(e) => set(i, "reps", e.currentTarget.value)}
        onfocus={(e) => e.currentTarget.select()}
      />
      <input
        class="num"
        inputmode="decimal"
        enterkeyhint="next"
        autocomplete="off"
        aria-label="Set {i + 1} {unit()}"
        placeholder="–"
        value={fwIn(s.weight)}
        onchange={(e) => set(i, "weight", e.currentTarget.value)}
        onfocus={(e) => e.currentTarget.select()}
      />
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
