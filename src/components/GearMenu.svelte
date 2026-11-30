<script lang="ts">
  // El engranaje de Home, como en Haze: al tocarlo gira y despliega un menu chico con Routines
  // (las rutinas guardadas), Settings y, en el APK, Update (busca, sigue la descarga en un aviso e instala). Se cierra tocando
  // afuera o con Atras.
  import { Settings as SettingsIcon, SlidersHorizontal, Download, CircleArrowUp, ListChecks } from "@lucide/svelte";
  import { nav } from "../lib/nav.svelte";
  import { canUpdate, menuUpdate, update } from "../lib/updater.svelte";
  import { app } from "../lib/store.svelte";
  import { programs } from "../lib/routines.svelte";

  let open = $state(false);
  let root: HTMLDivElement;

  const updateLine = $derived(
    update.status === "ready"
      ? `${update.latest?.version} ready · tap to install`
      : update.status === "downloading"
        ? `Downloading ${update.latest?.version}… ${Math.round(update.progress * 100)}%`
        : `Version ${update.current}`,
  );

  $effect(() => {
    if (!open) return;
    const release = nav.layer(() => (open = false));
    const outside = (e: PointerEvent) => {
      if (!root.contains(e.target as Node)) open = false;
    };
    addEventListener("pointerdown", outside, true);
    return () => {
      release();
      removeEventListener("pointerdown", outside, true);
    };
  });

  function run(action: () => unknown) {
    open = false;
    action();
  }
</script>

<div class="gear" class:open bind:this={root}>
  <button class="icon-btn" aria-label="Menu" aria-haspopup="menu" aria-expanded={open} onclick={() => (open = !open)}>
    <span class="cog"><SettingsIcon size={22} /></span>
  </button>

  {#if open}
    <div class="menu" role="menu">
      <button class="item" role="menuitem" onclick={() => run(() => nav.push({ name: "routines" }))}>
        <ListChecks size={20} />
        <span class="text"
          ><span class="name">Routines</span><span class="sub">{programs().length} saved · using {app.data.program}</span></span
        >
      </button>
      <button class="item" role="menuitem" onclick={() => run(() => nav.push({ name: "settings" }))}>
        <SlidersHorizontal size={20} />
        <span class="text"><span class="name">Settings</span><span class="sub">Theme, units, your data</span></span>
      </button>
      {#if canUpdate()}
        <button class="item" role="menuitem" onclick={() => run(menuUpdate)}>
          {#if update.status === "ready"}<CircleArrowUp size={20} class="ready" />
          {:else}<Download size={20} class={update.status === "checking" || update.status === "downloading" ? "bounce" : ""} />{/if}
          <span class="text"><span class="name">Update</span><span class="sub">{updateLine}</span></span>
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .gear {
    position: relative;
    margin-right: -6px;
  }
  .gear.open {
    z-index: 20;
  }
  .cog {
    display: grid;
    transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .open .cog {
    transform: rotate(75deg);
    color: var(--accent);
  }
  .menu {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    width: 250px;
    padding: 6px;
    border-radius: var(--radius);
    background: var(--sidebar);
    border: 1px solid var(--line-strong);
    box-shadow: var(--pop-shadow);
    transform-origin: top right;
    animation: grow 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  :global([data-theme="haze"]) .menu,
  :global([data-theme="warp"]) .menu {
    background: color-mix(in srgb, var(--bg) 94%, transparent);
  }
  @keyframes grow {
    from {
      opacity: 0;
      transform: scale(0.7, 0.55);
    }
  }
  .item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    text-align: left;
  }
  .item:active {
    background: var(--hover);
  }
  .item > :global(svg) {
    flex: none;
    color: var(--text-2);
  }
  .item > :global(svg.ready) {
    color: var(--accent);
  }
  .item > :global(svg.bounce) {
    animation: bounce 0.7s ease-in-out infinite;
  }
  @keyframes bounce {
    50% {
      transform: translateY(3px);
    }
  }
  .text {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .name {
    font-size: 15px;
    font-weight: 600;
  }
  .sub {
    font-size: 12.5px;
    color: var(--text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
