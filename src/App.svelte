<script lang="ts">
  // Esqueleto: barra de pestañas abajo en el celular, barra lateral en pantallas anchas
  // (como Ethereon). La vista actual sale de lib/nav.
  import { House, History as HistoryIcon, Dumbbell, ListChecks, Scale, Settings as SettingsIcon } from "@lucide/svelte";
  import Home from "./views/Home.svelte";
  import History from "./views/History.svelte";
  import Train from "./views/Train.svelte";
  import Exercises from "./views/Exercises.svelte";
  import ExerciseView from "./views/ExerciseView.svelte";
  import WorkoutView from "./views/WorkoutView.svelte";
  import RoutineView from "./views/RoutineView.svelte";
  import Body from "./views/Body.svelte";
  import Settings from "./views/Settings.svelte";
  import RestBar from "./components/RestBar.svelte";
  import Toasts from "./components/Toasts.svelte";
  import Confirm from "./components/Confirm.svelte";
  import Logo from "./components/Logo.svelte";
  import { app } from "./lib/store.svelte";
  import { nav, type Tab } from "./lib/nav.svelte";
  import { confirmState } from "./lib/ui.svelte";
  import { clock } from "./lib/format";

  const TABS: { id: Tab; label: string; icon: typeof House }[] = [
    { id: "home", label: "Home", icon: House },
    { id: "history", label: "History", icon: HistoryIcon },
    { id: "train", label: "Train", icon: Dumbbell },
    { id: "exercises", label: "Exercises", icon: ListChecks },
    { id: "body", label: "Body", icon: Scale },
  ];

  const v = $derived(nav.view);
  const key = $derived(JSON.stringify(v));

  let now = $state(Date.now());
  $effect(() => {
    if (!app.data.active) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
</script>

<div class="shell">
  <aside class="side">
    <div class="brand"><Logo size={30} /> GymTrack</div>
    {#each TABS as t}
      <button class="nav-item" class:on={nav.tab === t.id} onclick={() => nav.go(t.id)}>
        <t.icon size={18} />
        <span class="grow">{t.label}</span>
        {#if t.id === "train" && app.data.active}<span class="live num">{clock((now - app.data.active.start) / 1000)}</span>{/if}
      </button>
    {/each}
    <span class="grow"></span>
    <button class="nav-item" class:on={v.name === "settings"} onclick={() => nav.push({ name: "settings" })}>
      <SettingsIcon size={18} /> <span>Settings</span>
    </button>
  </aside>

  <main>
    {#key key}
      <div class="view">
        {#if v.name === "home"}<Home />
        {:else if v.name === "history"}<History />
        {:else if v.name === "train"}<Train />
        {:else if v.name === "exercises"}<Exercises />
        {:else if v.name === "body"}<Body />
        {:else if v.name === "settings"}<Settings />
        {:else if v.name === "exercise"}<ExerciseView id={v.id} />
        {:else if v.name === "workout"}<WorkoutView id={v.id} />
        {:else if v.name === "routine"}<RoutineView id={v.id} />
        {/if}
      </div>
    {/key}
  </main>

  <nav class="tabs">
    {#each TABS as t}
      <button class="tab" class:on={nav.tab === t.id} class:train={t.id === "train"} onclick={() => nav.go(t.id)} aria-label={t.label}>
        {#if t.id === "train"}
          <span class="fab" class:live={!!app.data.active}><t.icon size={22} /></span>
          <span class="tl">{app.data.active ? clock((now - app.data.active.start) / 1000) : t.label}</span>
        {:else}
          <t.icon size={21} />
          <span class="tl">{t.label}</span>
        {/if}
      </button>
    {/each}
  </nav>
</div>

<RestBar />
<Toasts />
{#if confirmState.open}<Confirm />{/if}

<style>
  .shell {
    min-height: 100%;
  }
  main {
    min-height: 100dvh;
  }
  .view {
    animation: view-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
    padding-top: env(safe-area-inset-top);
  }
  @keyframes view-in {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  .side {
    display: none;
  }

  /* ---------- pestañas (celular) ---------- */
  .tabs {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
    background: color-mix(in srgb, var(--sidebar) 86%, transparent);
    backdrop-filter: blur(20px) saturate(150%);
    -webkit-backdrop-filter: blur(20px) saturate(150%);
    border-top: 1px solid var(--line);
  }
  .tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 6px 0 2px;
    color: var(--text-3);
    font-size: 11px;
    font-weight: 560;
    transition: color 0.15s;
  }
  .tab.on {
    color: var(--accent);
  }
  .tab :global(svg) {
    transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .tab.on :global(svg) {
    transform: translateY(-1px) scale(1.06);
  }
  .tab.train {
    padding-top: 0;
  }
  .fab {
    display: grid;
    place-items: center;
    width: 46px;
    height: 34px;
    border-radius: 12px;
    background: var(--panel-2);
    color: var(--text-2);
    transition: background 0.2s, color 0.2s;
  }
  .tab.on .fab,
  .fab.live {
    background: var(--primary-bg);
    color: var(--accent-ink);
    box-shadow: 0 6px 18px -8px var(--accent);
  }
  .tab.on.train :global(svg) {
    transform: none;
  }
  .tl {
    font-variant-numeric: tabular-nums;
  }

  /* ---------- barra lateral (pantallas anchas) ---------- */
  @media (min-width: 900px) {
    .tabs {
      display: none;
    }
    .shell {
      display: grid;
      grid-template-columns: 220px 1fr;
    }
    .side {
      position: sticky;
      top: 0;
      height: 100dvh;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 16px 10px;
      background: var(--sidebar);
      backdrop-filter: var(--blur);
      border-right: 1px solid var(--line);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 680;
      font-size: 15px;
      letter-spacing: -0.01em;
      padding: 4px 8px 18px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 11px;
      height: 38px;
      padding: 0 10px;
      border-radius: var(--radius-sm);
      color: var(--text-2);
      font-weight: 540;
      transition: background 0.15s, color 0.15s;
    }
    .nav-item:hover {
      background: var(--hover);
      color: var(--text);
    }
    .nav-item.on {
      background: var(--panel-2);
      color: var(--text);
      box-shadow: inset 2px 0 0 var(--accent);
    }
    .nav-item.on :global(svg) {
      color: var(--accent);
    }
    .live {
      font-size: 12px;
      color: var(--accent);
    }
    .view :global(.page) {
      padding-bottom: 60px;
      padding-top: 28px;
    }
  }
</style>
