<script lang="ts">
  // Peso corporal: registro diario y grafico con la media de 7 dias (el peso de un dia
  // solo varia mucho por agua; la tendencia es lo que importa).
  import { Trash2 } from "@lucide/svelte";
  import LineChart from "../components/LineChart.svelte";
  import Seg from "../components/Seg.svelte";
  import { app, uid } from "../lib/store.svelte";
  import { fw, fwIn, toKg, unit } from "../lib/actions.svelte";
  import { dayKey, parseNum, toUnit, date } from "../lib/format";
  import { toast } from "../lib/ui.svelte";

  const sorted = $derived([...app.data.body].sort((a, b) => a.date.localeCompare(b.date)));
  const last = $derived(sorted.at(-1));
  // svelte-ignore state_referenced_locally
  let value = $state(fwIn(sorted.at(-1)?.weight) || "");
  let day = $state(dayKey(Date.now()));
  let range = $state<"1m" | "3m" | "all">("3m");

  const ts = (d: string) => new Date(`${d}T12:00:00`).getTime();
  const DAY = 86_400_000;
  const shown = $derived(
    range === "all" ? sorted : sorted.filter((b) => ts(b.date) >= Date.now() - (range === "1m" ? 30 : 91) * DAY),
  );
  const u = $derived(unit());
  const points = $derived(shown.map((b) => ({ x: ts(b.date), y: toUnit(b.weight, u) })));
  const avg = (list: typeof sorted, end: number) => {
    const win = list.filter((b) => ts(b.date) <= end && ts(b.date) > end - 7 * DAY);
    return win.length ? win.reduce((a, b) => a + b.weight, 0) / win.length : null;
  };
  const trend = $derived(shown.map((b) => ({ x: ts(b.date), y: toUnit(avg(sorted, ts(b.date)) ?? b.weight, u) })));
  /** Peso corporal con un decimal (los promedios dan 79.8237...). */
  const one = (kg: number) => toUnit(kg, u).toFixed(1);
  const now7 = $derived(last ? avg(sorted, ts(last.date)) : null);
  const prev7 = $derived(last ? avg(sorted, ts(last.date) - 7 * DAY) : null);

  function add() {
    const v = parseNum(String(value));
    if (!v || v <= 0) return;
    const kg = toKg(v);
    const existing = app.data.body.find((b) => b.date === day);
    if (existing) existing.weight = kg;
    else app.data.body.push({ id: uid(), date: day, weight: kg });
    toast(`Logged ${fw(kg)} ${unit()}`, "ok");
  }
</script>

<div class="page">
  <div class="page-head"><h1 class="grow">Body weight</h1></div>

  <div class="card pad entry">
    <div class="row">
      <label class="field grow">Weight ({unit()}) <input class="num big-in" inputmode="decimal" bind:value placeholder="0.0" /></label>
      <label class="field">Date <input type="date" bind:value={day} max={dayKey(Date.now())} /></label>
    </div>
    <button class="btn primary block" onclick={add}>Log weight</button>
  </div>

  {#if sorted.length}
    <div class="stats tiles">
      <div class="stat card">
        <div class="label">Latest</div>
        <div class="value">{fw(last!.weight)}<small>{u}</small></div>
      </div>
      <div class="stat card">
        <div class="label">7-day average</div>
        <div class="value">{now7 ? one(now7) : "–"}<small>{u}</small></div>
        {#if now7 && prev7}
          <div class="delta">{now7 - prev7 >= 0 ? "+" : ""}{one(now7 - prev7)} {u} vs last week</div>
        {/if}
      </div>
    </div>

    <div class="card chart-card">
      <div class="row head">
        <span class="grow legend faint"><i class="k1"></i> Daily <i class="k2"></i> 7-day average</span>
      </div>
      <LineChart {points} {trend} format={(v) => v.toFixed(1)} unit={u} height={200} />
      <div class="ranges">
        <Seg
          bind:value={range}
          options={[
            { value: "1m", label: "1M" },
            { value: "3m", label: "3M" },
            { value: "all", label: "All" },
          ]}
        />
      </div>
    </div>

    <div class="section-title">Entries</div>
    <div class="card list">
      {#each [...sorted].reverse().slice(0, 30) as b (b.id)}
        <div class="tap">
          <span class="grow">{date(ts(b.date))}</span>
          <b class="num">{fw(b.weight)} {u}</b>
          <button class="icon-btn" aria-label="Delete" onclick={() => (app.data.body = app.data.body.filter((x) => x.id !== b.id))}
            ><Trash2 size={16} /></button
          >
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty"><p>Log your weight a few times a week to see the trend.</p></div>
  {/if}
</div>

<style>
  .entry {
    display: grid;
    gap: 12px;
  }
  .entry .row {
    align-items: flex-start;
  }
  .big-in {
    font-size: 18px;
    font-weight: 650;
  }
  .tiles {
    margin: 12px 0;
  }
  .chart-card {
    padding: 14px;
  }
  .head {
    margin-bottom: 30px;
  }
  .legend {
    font-size: 12.5px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .legend i {
    display: inline-block;
    width: 14px;
    height: 2px;
    border-radius: 2px;
  }
  .k1 {
    background: var(--accent);
  }
  .k2 {
    background: var(--text-3);
    margin-left: 8px;
  }
  .ranges {
    margin-top: 12px;
  }
</style>
