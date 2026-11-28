<script lang="ts">
  // Temporizador de descanso flotante: arranca solo al marcar un set. -15 / +15 / Skip.
  import { Timer } from "@lucide/svelte";
  import { clock } from "../lib/format";
  import { rest } from "../lib/ui.svelte";
  import { fly } from "svelte/transition";
  import { backOut } from "svelte/easing";

  const pct = $derived(rest.total ? Math.min(1, rest.left / rest.total) : 0);
</script>

{#if rest.running}
  <div class="rest card" class:done={rest.left === 0} transition:fly={{ y: 30, duration: 260, easing: backOut }}>
    <div class="fill" style="transform: scaleX({pct})"></div>
    <Timer size={18} />
    <div class="grow">
      <div class="time num">{rest.left ? clock(rest.left) : "Go!"}</div>
      <div class="label faint ellipsis">{rest.left ? rest.label || "Rest" : "Rest is over"}</div>
    </div>
    <button class="btn sm" onclick={() => rest.add(-15)}>−15</button>
    <button class="btn sm" onclick={() => rest.add(15)}>+15</button>
    <button class="btn sm primary" onclick={() => rest.stop()}>{rest.left ? "Skip" : "Done"}</button>
  </div>
{/if}

<style>
  .rest {
    position: fixed;
    left: 12px;
    right: 12px;
    bottom: calc(74px + env(safe-area-inset-bottom));
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 10px 10px 14px;
    overflow: hidden;
    background: var(--sidebar);
    box-shadow: var(--pop-shadow);
    border-color: color-mix(in srgb, var(--accent) 40%, var(--line));
  }
  :global([data-theme="haze"]) .rest,
  :global([data-theme="warp"]) .rest {
    background: color-mix(in srgb, var(--bg) 90%, transparent);
  }
  .fill {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--accent) 12%, transparent);
    transform-origin: left;
    transition: transform 0.25s linear;
    pointer-events: none;
  }
  .rest > :global(*) {
    position: relative;
  }
  .rest > :global(svg) {
    color: var(--accent);
  }
  .time {
    font-size: 19px;
    font-weight: 680;
    letter-spacing: -0.01em;
  }
  .label {
    font-size: 12px;
  }
  .done {
    animation: pulse 0.9s ease-in-out infinite alternate;
  }
  @keyframes pulse {
    to {
      border-color: var(--accent);
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent);
    }
  }
  @media (min-width: 900px) {
    .rest {
      left: auto;
      right: 24px;
      bottom: 24px;
      width: 380px;
    }
  }
</style>
