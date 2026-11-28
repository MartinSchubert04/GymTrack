<script lang="ts">
  // Mini grafico de tendencia para listas (sin ejes): ultimo punto en el acento.
  let { values, width = 64, height = 24 }: { values: number[]; width?: number; height?: number } = $props();
  const d = $derived.by(() => {
    if (values.length < 2) return "";
    const lo = Math.min(...values),
      hi = Math.max(...values);
    const span = hi - lo || 1;
    return values
      .map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * (width - 6) + 3).toFixed(1)},${(3 + (1 - (v - lo) / span) * (height - 6)).toFixed(1)}`)
      .join("");
  });
  const end = $derived.by(() => {
    if (values.length < 2) return null;
    const lo = Math.min(...values),
      hi = Math.max(...values);
    return { x: width - 3, y: 3 + (1 - (values.at(-1)! - lo) / (hi - lo || 1)) * (height - 6) };
  });
</script>

{#if d}
  <svg {width} {height} viewBox="0 0 {width} {height}" aria-hidden="true">
    <path {d} />
    {#if end}<circle cx={end.x} cy={end.y} r="2.5" />{/if}
  </svg>
{/if}

<style>
  svg {
    flex: none;
  }
  path {
    fill: none;
    stroke: var(--text-3);
    stroke-width: 1.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  circle {
    fill: var(--accent);
  }
</style>
