<script lang="ts">
  // Hoja: sube desde abajo en el celular y es un dialogo centrado en pantallas anchas.
  // Atras del celular la cierra (lib/nav).
  import type { Snippet } from "svelte";
  import { onMount } from "svelte";
  import { X } from "@lucide/svelte";
  import { nav } from "../lib/nav.svelte";
  import { fadeQuick, sheetIn, sheetOut } from "../lib/ui.svelte";

  let {
    title,
    onclose,
    children,
    footer,
    actions,
    tall = false,
  }: {
    title: string;
    onclose: () => void;
    children: Snippet;
    footer?: Snippet;
    actions?: Snippet;
    tall?: boolean;
  } = $props();

  onMount(() => nav.layer(() => onclose()));
</script>

<div class="scrim" role="presentation" onclick={() => nav.back()} transition:fadeQuick></div>
<div class="sheet card" class:tall role="dialog" aria-modal="true" aria-label={title} in:sheetIn out:sheetOut>
  <div class="handle" aria-hidden="true"></div>
  <header class="row">
    <h2 class="grow ellipsis">{title}</h2>
    {@render actions?.()}
    <button class="icon-btn" aria-label="Close" onclick={() => nav.back()}><X size={20} /></button>
  </header>
  <div class="body">{@render children()}</div>
  {#if footer}<footer>{@render footer()}</footer>{/if}
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(2px);
    z-index: 60;
  }
  .sheet {
    position: fixed;
    z-index: 61;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 88dvh;
    display: flex;
    flex-direction: column;
    border-radius: 18px 18px 0 0;
    border-bottom: 0;
    background: var(--sidebar);
    backdrop-filter: blur(30px) saturate(140%);
    box-shadow: var(--pop-shadow);
    padding-bottom: env(safe-area-inset-bottom);
  }
  :global([data-theme="haze"]) .sheet,
  :global([data-theme="warp"]) .sheet {
    background: color-mix(in srgb, var(--bg) 92%, transparent);
  }
  .sheet.tall {
    height: 88dvh;
  }
  .handle {
    width: 38px;
    height: 4px;
    border-radius: 4px;
    background: var(--line-strong);
    margin: 8px auto 0;
  }
  header {
    padding: 6px 10px 8px 18px;
  }
  h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 650;
    letter-spacing: -0.01em;
  }
  .body {
    flex: 1;
    overflow-y: auto;
    padding: 4px 18px 18px;
    overscroll-behavior: contain;
  }
  footer {
    padding: 12px 18px 16px;
    border-top: 1px solid var(--line);
    display: flex;
    gap: 8px;
  }
  @media (min-width: 760px) {
    .sheet {
      left: 50%;
      top: 50%;
      bottom: auto;
      width: 540px;
      max-height: 84vh;
      transform: translate(-50%, -50%);
      border-radius: var(--radius);
      border-bottom: var(--border) solid var(--line);
    }
    .sheet.tall {
      height: 80vh;
    }
    .handle {
      display: none;
    }
    header {
      padding-top: 12px;
    }
  }
</style>
