<script lang="ts">
  // Mapa de calor de entrenamientos (como el de GitHub): una columna por semana, lunes
  // arriba. Una sola tonalidad: mas sets, mas intenso. Tocar un dia muestra cuantos sets.
  import { dayKey, weekStart, date } from "../lib/format";

  let { counts, weeks = 18 }: { counts: Map<string, number>; weeks?: number } = $props();

  const DAY = 86_400_000;
  const grid = $derived.by(() => {
    const first = weekStart(Date.now()) - (weeks - 1) * 7 * DAY;
    const today = Date.now();
    return Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const t = first + (w * 7 + d) * DAY + 3600_000 * 12;
        return { t, n: counts.get(dayKey(t)) ?? 0, future: t > today };
      }),
    );
  });
  const level = (n: number) => (n === 0 ? 0 : n < 10 ? 1 : n < 18 ? 2 : n < 26 ? 3 : 4);
  let sel = $state<{ t: number; n: number } | null>(null);
  // Nombre del mes en la primera semana de cada mes; si dos quedan a menos de 3 columnas
  // (la primera semana del grafico cae a fin de mes), se saltea el de la izquierda.
  const months = $derived.by(() => {
    const out = grid.map((col, i) => {
      const m = new Date(col[0].t).getMonth();
      const prev = i ? new Date(grid[i - 1][0].t).getMonth() : -1;
      return m !== prev ? new Date(col[0].t).toLocaleDateString("en-US", { month: "short" }) : "";
    });
    for (let i = 0; i < out.length; i++) if (out[i] && out.slice(i + 1, i + 3).some(Boolean)) out[i] = "";
    return out;
  });
</script>

<div class="heat">
  <div class="months" style="--w: {weeks}">
    {#each months as m}<span>{m}</span>{/each}
  </div>
  <div class="cols" style="--w: {weeks}">
    {#each grid as col}
      <div class="col">
        {#each col as c}
          <button
            class="cell l{level(c.n)}"
            class:future={c.future}
            aria-label="{date(c.t)}: {c.n} sets"
            onclick={() => (sel = c)}
            onpointerenter={(e) => e.pointerType === "mouse" && (sel = c)}
          ></button>
        {/each}
      </div>
    {/each}
  </div>
  <div class="foot row">
    <span class="faint grow">
      {#if sel}{date(sel.t)} · {sel.n ? `${sel.n} sets` : "Rest day"}{:else}Last {weeks} weeks{/if}
    </span>
    <span class="faint">Less</span>
    {#each [0, 1, 2, 3, 4] as l}<span class="cell l{l} key"></span>{/each}
    <span class="faint">More</span>
  </div>
</div>

<style>
  .heat {
    font-size: 12px;
  }
  .months,
  .cols {
    display: grid;
    grid-template-columns: repeat(var(--w), 1fr);
    gap: 3px;
  }
  .months span {
    color: var(--text-3);
    font-size: 11px;
    height: 16px;
    white-space: nowrap;
    overflow: visible;
  }
  .col {
    display: grid;
    gap: 3px;
  }
  .cell {
    aspect-ratio: 1;
    border-radius: 3px;
    background: var(--panel-2);
    transition: transform 0.12s;
  }
  .cell:active {
    transform: scale(0.85);
  }
  .cell.future {
    opacity: 0.3;
    pointer-events: none;
  }
  .l1 {
    background: color-mix(in srgb, var(--accent) 30%, var(--panel-2));
  }
  .l2 {
    background: color-mix(in srgb, var(--accent) 55%, var(--panel-2));
  }
  .l3 {
    background: color-mix(in srgb, var(--accent) 78%, var(--panel-2));
  }
  .l4 {
    background: var(--accent);
  }
  .foot {
    margin-top: 10px;
    gap: 4px;
  }
  .key {
    width: 11px;
    height: 11px;
    display: inline-block;
  }
</style>
