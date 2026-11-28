<script lang="ts">
  import { flip } from "svelte/animate";
  import { Check, Trophy, Info, TriangleAlert, LoaderCircle } from "@lucide/svelte";
  import { toasts } from "../lib/ui.svelte";
  import { fly } from "svelte/transition";
  import { backOut } from "svelte/easing";
</script>

<div class="toasts" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast card {t.kind}" animate:flip={{ duration: 200 }} transition:fly={{ y: -16, duration: 240, easing: backOut }}>
      {#if t.busy}<LoaderCircle size={16} class="spin" />{:else if t.kind === "ok"}<Check size={16} />{:else if t.kind === "pr"}<Trophy size={16} />{:else if t.kind === "bad"}<TriangleAlert
          size={16}
        />{:else}<Info size={16} />{/if}
      <span>{t.text}</span>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    top: calc(10px + env(safe-area-inset-top));
    left: 50%;
    transform: translateX(-50%);
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(420px, calc(100vw - 24px));
    pointer-events: none;
  }
  .toast {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 14px;
    background: var(--sidebar);
    box-shadow: var(--pop-shadow);
    font-weight: 540;
    font-size: 14px;
  }
  :global([data-theme="haze"]) .toast,
  :global([data-theme="warp"]) .toast {
    background: color-mix(in srgb, var(--bg) 92%, transparent);
  }
  .toast.ok :global(svg) {
    color: var(--ok);
  }
  .toast.pr {
    border-color: color-mix(in srgb, var(--pr) 50%, transparent);
  }
  .toast.pr :global(svg) {
    color: var(--pr);
  }
  .toast.bad :global(svg) {
    color: var(--danger);
  }
  .toast.info :global(svg) {
    color: var(--accent);
  }
  .toast :global(.spin) {
    color: var(--accent);
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
