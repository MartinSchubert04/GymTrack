<script lang="ts">
  // Cronometro, la segunda pestaña: el tiempo grande, Start / Pause y Reset. Nada mas. Sigue
  // contando al cambiar de pestaña o con la app cerrada (lib/stopwatch).
  import { clock } from "../lib/format";
  import { stopwatch } from "../lib/stopwatch.svelte";

  let now = $state(Date.now());
  $effect(() => {
    if (!stopwatch.running) return;
    now = Date.now();
    const t = setInterval(() => (now = Date.now()), 100);
    return () => clearInterval(t);
  });

  const ms = $derived(stopwatch.elapsed(stopwatch.running ? now : 0));
</script>

<div class="page">
  <div class="page-head"><h1 class="grow">Stopwatch</h1></div>

  <div class="watch">
    <div class="time num" class:paused={!stopwatch.running && ms > 0}>
      {clock(ms / 1000)}<small>.{Math.floor(ms / 100) % 10}</small>
    </div>
    <div class="controls">
      <button class="btn lg" disabled={!ms} onclick={() => stopwatch.reset()}>Reset</button>
      <button class="btn lg primary" onclick={() => stopwatch.toggle()}>
        {stopwatch.running ? "Pause" : ms ? "Resume" : "Start"}
      </button>
    </div>
  </div>
</div>

<style>
  .watch {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 36px;
    padding-top: 16vh;
  }
  .time {
    font-size: 76px;
    font-weight: 600;
    letter-spacing: -0.03em;
    line-height: 1;
  }
  .time small {
    font-size: 0.45em;
    color: var(--text-3);
  }
  .paused {
    color: var(--text-2);
  }
  .controls {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    width: min(100%, 340px);
  }
</style>
