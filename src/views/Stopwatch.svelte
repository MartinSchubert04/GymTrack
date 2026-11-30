<script lang="ts">
  // Cronometro, la segunda pestaña: el tiempo grande en el medio y Start / Pause y Reset abajo,
  // a mano del pulgar. Nada mas. Sigue contando al cambiar de pestaña o con la app cerrada
  // (lib/stopwatch).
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

<div class="page watch-page">
  <div class="page-head"><h1 class="grow">Stopwatch</h1></div>

  <div class="watch">
    <div class="face">
      <div class="time num" class:paused={!stopwatch.running && ms > 0}>
        {clock(ms / 1000)}<small>.{Math.floor(ms / 100) % 10}</small>
      </div>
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
  /* Toda la pantalla: el tiempo centrado y los botones pegados arriba de la barra de pestañas. */
  .watch-page {
    display: flex;
    flex-direction: column;
    min-height: calc(100dvh - env(safe-area-inset-top));
    padding-bottom: calc(88px + env(safe-area-inset-bottom));
  }
  .watch {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .face {
    flex: 1;
    display: grid;
    place-items: center;
    padding-bottom: 6vh;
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
  @media (min-width: 900px) {
    .watch-page {
      min-height: 100dvh;
    }
  }
</style>
