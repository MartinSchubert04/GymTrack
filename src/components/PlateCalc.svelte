<script lang="ts">
  // Calculadora de discos: que poner de cada lado de la barra para llegar a un peso.
  import Sheet from "./Sheet.svelte";
  import { app } from "../lib/store.svelte";
  import { fwIn, unit } from "../lib/actions.svelte";
  import { parseNum } from "../lib/format";

  let { kg, onclose }: { kg: number | null; onclose: () => void } = $props();

  const s = $derived(app.data.settings);
  // svelte-ignore state_referenced_locally
  let target = $state(fwIn(kg) || "");
  // svelte-ignore state_referenced_locally
  let bar = $state(fwIn(app.data.settings.barKg));

  const result = $derived.by(() => {
    const t = parseNum(String(target)) ?? 0;
    const b = parseNum(String(bar)) ?? 0;
    let side = (t - b) / 2;
    if (side < 0) return { plates: [] as number[], rest: 0, ok: t > 0 && t === b };
    const plates: number[] = [];
    for (const p of [...s.plates].sort((a, b) => b - a)) {
      while (side >= p - 1e-9) {
        plates.push(p);
        side -= p;
      }
    }
    return { plates, rest: Math.round(side * 2 * 100) / 100, ok: true };
  });
  const maxPlate = $derived(Math.max(...s.plates));
</script>

<Sheet title="Plate calculator" {onclose}>
  <div class="grid2">
    <label class="field">
      Target ({unit()})
      <input type="text" inputmode="decimal" bind:value={target} />
    </label>
    <label class="field">
      Bar ({unit()})
      <input type="text" inputmode="decimal" bind:value={bar} />
    </label>
  </div>

  <div class="bar">
    <div class="sleeve"></div>
    <div class="plates">
      {#each result.plates as p, i}
        <div class="plate pop-in" style="--h: {38 + (p / maxPlate) * 62}%; --i: {i}">
          <span>{+p.toFixed(2)}</span>
        </div>
      {/each}
    </div>
    <div class="end"></div>
  </div>

  <p class="muted center">
    {#if !result.ok}
      The target is lighter than the bar.
    {:else if !result.plates.length}
      Just the bar.
    {:else}
      Per side: <b>{result.plates.map((p) => +p.toFixed(2)).join(" + ")}</b> {unit()}
    {/if}
    {#if result.rest > 0}<br /><span class="warn">{result.rest} {unit()} can't be loaded with your plates.</span>{/if}
  </p>
  <p class="faint center small">Plates are set in Settings.</p>
</Sheet>

<style>
  .bar {
    display: flex;
    align-items: center;
    height: 150px;
    margin: 22px 0 8px;
  }
  .sleeve {
    width: 34%;
    height: 12px;
    background: var(--line-strong);
    border-radius: 3px 0 0 3px;
  }
  .plates {
    display: flex;
    align-items: center;
    gap: 3px;
    height: 100%;
  }
  .plate {
    width: 22px;
    height: var(--h);
    border-radius: 5px;
    background: var(--accent);
    color: var(--accent-ink);
    display: grid;
    place-items: center;
    animation-delay: calc(var(--i) * 40ms);
  }
  .plate span {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 11px;
    font-weight: 650;
  }
  .end {
    flex: 1;
    height: 12px;
    background: var(--line-strong);
    border-radius: 0 3px 3px 0;
    margin-left: 3px;
    max-width: 40px;
  }
  .center {
    text-align: center;
    line-height: 1.6;
  }
  .small {
    font-size: 12.5px;
  }
  .warn {
    color: var(--warn);
  }
</style>
