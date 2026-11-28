<script lang="ts">
  // Avisos: abajo, encima de la barra de pestañas (y del descanso si esta corriendo). Se borran
  // deslizandolos a la derecha o a la izquierda.
  import { flip } from "svelte/animate";
  import { Check, Trophy, Info, TriangleAlert, LoaderCircle } from "@lucide/svelte";
  import { dismiss, rest, toasts } from "../lib/ui.svelte";
  import { fly } from "svelte/transition";
  import { backOut } from "svelte/easing";

  let drag = $state<{ id: number; x0: number; dx: number } | null>(null);
  function down(e: PointerEvent, id: number) {
    drag = { id, x0: e.clientX, dx: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (drag) drag.dx = e.clientX - drag.x0;
  }
  function up() {
    if (drag && Math.abs(drag.dx) > 70) dismiss(drag.id);
    drag = null;
  }
</script>

<div class="toasts" class:above-rest={rest.running} aria-live="polite">
  {#each toasts as t (t.id)}
    <div
      class="toast card {t.kind}"
      role="status"
      style={drag?.id === t.id ? `transform: translateX(${drag.dx}px); opacity: ${1 - Math.min(Math.abs(drag.dx) / 200, 0.7)}; transition: none` : ""}
      onpointerdown={(e) => down(e, t.id)}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={() => (drag = null)}
      animate:flip={{ duration: 200 }}
      transition:fly={{ y: 16, duration: 240, easing: backOut }}
    >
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
    bottom: calc(78px + env(safe-area-inset-bottom));
    left: 50%;
    transform: translateX(-50%);
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(420px, calc(100vw - 24px));
    pointer-events: none;
  }
  /* Con el descanso corriendo, arriba de su barra. */
  .toasts.above-rest {
    bottom: calc(146px + env(safe-area-inset-bottom));
  }
  @media (min-width: 900px) {
    .toasts {
      bottom: 24px;
    }
    .toasts.above-rest {
      bottom: 100px;
    }
  }
  .toast {
    pointer-events: auto;
    touch-action: pan-y;
    user-select: none;
    transition: transform 0.2s, opacity 0.2s;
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
