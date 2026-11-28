<script lang="ts">
  // Grafico de una serie en el tiempo: linea de 2 px, relleno al 10 %, punto final con su
  // valor, y una linea vertical que sigue al dedo o al mouse con el valor del punto mas
  // cercano. Un solo eje Y; la grilla es gris y finita.
  import { shortDate } from "../lib/format";

  type Pt = { x: number; y: number; label?: string };
  let {
    points,
    format = (v: number) => String(Math.round(v)),
    unit = "",
    height = 220,
    trend = [] as Pt[],
    zero = false,
  }: {
    points: Pt[];
    format?: (v: number) => string;
    unit?: string;
    height?: number;
    /** Linea secundaria (media movil), mas tenue. */
    trend?: Pt[];
    /** Empezar el eje Y en 0 (volumen) o ajustarlo a los datos (pesos). */
    zero?: boolean;
  } = $props();

  let width = $state(600);
  const pad = { l: 44, r: 16, t: 14, b: 26 };

  const xs = $derived(points.map((p) => p.x));
  const x0 = $derived(Math.min(...xs));
  const x1 = $derived(Math.max(...xs) === x0 ? x0 + 86_400_000 : Math.max(...xs));

  function nice(lo: number, hi: number, n = 4) {
    if (hi === lo) {
      hi = lo + 1;
      lo = Math.max(0, lo - 1);
    }
    const raw = (hi - lo) / n;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
    const a = Math.floor(lo / step) * step;
    const b = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = a; v <= b + step / 2; v += step) ticks.push(+v.toFixed(6));
    return { lo: a, hi: b, ticks };
  }

  const scale = $derived.by(() => {
    const ys = [...points, ...trend].map((p) => p.y);
    const lo = Math.min(...ys),
      hi = Math.max(...ys);
    const span = hi - lo || hi * 0.1 || 1;
    return nice(zero ? 0 : Math.max(0, lo - span * 0.15), hi + span * 0.1);
  });

  const W = $derived(width);
  const H = $derived(height);
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - scale.lo) / (scale.hi - scale.lo)) * (H - pad.t - pad.b);

  const path = (ps: Pt[]) => ps.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
  const line = $derived(path(points));
  const area = $derived(
    points.length > 1
      ? `${line}L${sx(points.at(-1)!.x).toFixed(1)},${H - pad.b}L${sx(points[0].x).toFixed(1)},${H - pad.b}Z`
      : "",
  );
  const trendPath = $derived(trend.length > 1 ? path(trend) : "");

  // Marcas del eje X: hasta 5 fechas repartidas.
  const xticks = $derived.by(() => {
    const n = Math.max(2, Math.min(5, Math.floor((W - pad.l - pad.r) / 90)));
    return Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * i) / (n - 1));
  });

  let hover = $state<number | null>(null);
  function move(e: PointerEvent) {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = 0,
      d = Infinity;
    points.forEach((p, i) => {
      const dd = Math.abs(sx(p.x) - px);
      if (dd < d) {
        d = dd;
        best = i;
      }
    });
    hover = best;
  }
  const hp = $derived(hover == null ? null : points[hover]);
  const last = $derived(points.at(-1));
  const tipLeft = $derived(hp ? Math.min(Math.max(sx(hp.x), 70), W - 70) : 0);
</script>

<div class="chart" bind:clientWidth={width} style="height: {height}px">
  {#if points.length}
    <svg
      viewBox="0 0 {W} {H}"
      width={W}
      height={H}
      role="img"
      aria-label="Chart"
      onpointermove={move}
      onpointerdown={move}
      onpointerleave={(e) => e.pointerType === "mouse" && (hover = null)}
    >
      {#each scale.ticks as t}
        <line class="grid" x1={pad.l} x2={W - pad.r} y1={sy(t)} y2={sy(t)} />
        <text class="tick num" x={pad.l - 8} y={sy(t) + 4} text-anchor="end">{format(t)}</text>
      {/each}
      {#each xticks as t, i}
        <text class="tick" x={sx(t)} y={H - 6} text-anchor={i === 0 ? "start" : i === xticks.length - 1 ? "end" : "middle"}
          >{shortDate(t)}</text
        >
      {/each}
      {#if area}<path class="area" d={area} />{/if}
      {#if trendPath}<path class="trend" d={trendPath} />{/if}
      <path class="line" d={line} />
      {#if points.length < 40}
        {#each points as p}
          <circle class="dot" cx={sx(p.x)} cy={sy(p.y)} r="3" />
        {/each}
      {/if}
      {#if last}
        <circle class="end" cx={sx(last.x)} cy={sy(last.y)} r="5" />
      {/if}
      {#if hp}
        <line class="cross" x1={sx(hp.x)} x2={sx(hp.x)} y1={pad.t} y2={H - pad.b} />
        <circle class="end" cx={sx(hp.x)} cy={sy(hp.y)} r="5" />
      {/if}
    </svg>
    {#if hp}
      <div class="tip card" style="left: {tipLeft}px">
        <b class="num">{format(hp.y)}{unit ? ` ${unit}` : ""}</b>
        <span>{hp.label ?? shortDate(hp.x)}</span>
      </div>
    {/if}
  {/if}
</div>

<style>
  .chart {
    position: relative;
    width: 100%;
    touch-action: pan-y;
  }
  svg {
    display: block;
    overflow: visible;
  }
  .grid {
    stroke: var(--chart-grid);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-3);
    font-size: 11px;
    font-family: var(--font);
  }
  .area {
    fill: var(--accent);
    opacity: 0.1;
  }
  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .trend {
    fill: none;
    stroke: var(--text-3);
    stroke-width: 1.5;
    stroke-dasharray: none;
    opacity: 0.8;
  }
  .dot {
    fill: var(--accent);
    stroke: var(--panel);
    stroke-width: 2;
  }
  .end {
    fill: var(--accent);
    stroke: var(--panel);
    stroke-width: 2;
  }
  .cross {
    stroke: var(--text-3);
    stroke-width: 1;
  }
  .tip {
    position: absolute;
    top: -6px;
    transform: translate(-50%, -100%);
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    background: var(--sidebar);
    box-shadow: var(--pop-shadow);
    pointer-events: none;
    white-space: nowrap;
    z-index: 2;
  }
  .tip b {
    font-size: 14px;
  }
  .tip span {
    font-size: 11.5px;
    color: var(--text-2);
  }
</style>
