<script lang="ts">
  // Confirmacion con el estilo de la app en vez del confirm() del navegador.
  import { TriangleAlert, CircleHelp } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { confirmState as c, fadeQuick, pop } from "../lib/ui.svelte";
  import { nav } from "../lib/nav.svelte";

  // Atras del celular cancela, como tocar afuera.
  onMount(() => nav.layer(() => c.resolve?.(false)));
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && c.resolve?.(false)} />

<div class="scrim" role="presentation" onclick={() => c.resolve?.(false)} transition:fadeQuick></div>
<div class="center">
  <div class="dialog card" class:danger={c.danger} role="alertdialog" aria-modal="true" transition:pop>
    <div class="icon">
      {#if c.danger}<TriangleAlert size={20} />{:else}<CircleHelp size={20} />{/if}
    </div>
    <div>
      <h3>{c.title}</h3>
      {#if c.body}<p class="muted">{c.body}</p>{/if}
    </div>
    <div class="row actions">
      <button class="btn" onclick={() => c.resolve?.(false)}>Cancel</button>
      <button class="btn {c.danger ? 'danger solid' : 'primary'}" onclick={() => c.resolve?.(true)}>{c.confirm}</button>
    </div>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(2px);
    z-index: 90;
  }
  .center {
    position: fixed;
    inset: 0;
    z-index: 91;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
  .dialog {
    pointer-events: auto;
    width: min(420px, calc(100vw - 32px));
    padding: 20px;
    background: var(--sidebar);
    box-shadow: var(--pop-shadow);
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 14px;
  }
  :global([data-theme="haze"]) .dialog,
  :global([data-theme="warp"]) .dialog {
    background: color-mix(in srgb, var(--bg) 94%, transparent);
  }
  .icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .danger .icon {
    color: var(--danger);
    background: color-mix(in srgb, var(--danger) 14%, transparent);
  }
  h3 {
    margin: 8px 0 4px;
    font-size: 16px;
  }
  p {
    margin: 0;
    line-height: 1.5;
    font-size: 14px;
  }
  .actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
    margin-top: 14px;
  }
  .btn.danger.solid {
    background: var(--danger);
    color: #fff;
    border-color: transparent;
  }
</style>
