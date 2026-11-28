<script lang="ts">
  // El entrenamiento en curso: nombre, Finish, el registro de sets y Discard. Se abre desde
  // el Start de cada dia en Home.
  import { ArrowLeft } from "@lucide/svelte";
  import Logger from "../components/Logger.svelte";
  import { app } from "../lib/store.svelte";
  import { finishWorkout } from "../lib/actions.svelte";
  import { nav } from "../lib/nav.svelte";
  import { ask, rest, toast } from "../lib/ui.svelte";

  const active = $derived(app.data.active);

  async function finish() {
    if (!active) return;
    const pending = active.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    const done = active.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    if (!done) {
      const ok = await ask({ title: "Nothing logged yet", body: "No set is checked. Discard this workout?", confirm: "Discard", danger: true });
      if (ok) {
        app.data.active = null;
        rest.stop();
        nav.back();
      }
      return;
    }
    if (pending) {
      const ok = await ask({
        title: "Finish workout?",
        body: `${pending} set${pending === 1 ? " isn't" : "s aren't"} checked and will be dropped.`,
        confirm: "Finish",
      });
      if (!ok) return;
    }
    const saved = finishWorkout();
    rest.stop();
    if (saved) {
      toast("Workout saved", "ok");
      nav.go("history");
      nav.push({ name: "workout", id: saved.id });
    }
  }

  async function discard() {
    const ok = await ask({ title: "Discard workout?", body: "Everything logged in this session is lost.", confirm: "Discard", danger: true });
    if (!ok) return;
    app.data.active = null;
    rest.stop();
    nav.back();
  }
</script>

<div class="page">
  {#if active}
    <div class="page-head sticky">
      <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
      <input class="name grow" bind:value={active.name} aria-label="Workout name" />
      <button class="btn primary" onclick={finish}>Finish</button>
    </div>
    <Logger workout={active} live />
    <button class="btn ghost danger block discard" onclick={discard}>Discard workout</button>
  {:else}
    <div class="page-head">
      <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
      <h1>Workout</h1>
    </div>
    <div class="empty"><p>No workout in progress. Start one from Home.</p></div>
  {/if}
</div>

<style>
  .sticky {
    position: sticky;
    top: 0;
    z-index: 5;
    margin: -18px -16px 14px;
    padding: calc(12px + env(safe-area-inset-top)) 12px 12px;
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--line);
  }
  .name {
    font-size: 19px;
    font-weight: 660;
    letter-spacing: -0.02em;
    background: none;
    border-color: transparent;
    padding-left: 4px;
  }
  .name:focus-visible {
    background: var(--panel-2);
  }
  .discard {
    margin-top: 10px;
  }
</style>
