<script lang="ts">
  // Un ejercicio de un entrenamiento del historial, para corregirlo: nota y los sets en la
  // misma grilla que la rutina de Home (reps y peso de cada set, o minutos y velocidad).
  import { EllipsisVertical, StickyNote } from "@lucide/svelte";
  import { app } from "../lib/store.svelte";
  import { isCardio } from "../lib/library";
  import { exUnit, newSet } from "../lib/actions.svelte";
  import EquipIcon from "./EquipIcon.svelte";
  import SetGrid from "./SetGrid.svelte";
  import { expand } from "../lib/ui.svelte";
  import { nav } from "../lib/nav.svelte";
  import type { Entry } from "../lib/types";

  let { entry, onmenu }: { entry: Entry; onmenu: () => void } = $props();

  const ex = $derived(app.exercise(entry.exerciseId));

  let noteOpen = $state(false);
  // svelte-ignore state_referenced_locally
  if (entry.note) noteOpen = true;
</script>

<section class="entry card">
  <header class="row">
    <EquipIcon equipment={ex.equipment} />
    <button class="title grow" onclick={() => nav.push({ name: "exercise", id: ex.id })}>
      <span class="ellipsis">{ex.name}</span>
    </button>
    {#if !noteOpen}
      <button class="icon-btn" aria-label="Add note" onclick={() => (noteOpen = true)}><StickyNote size={17} /></button>
    {/if}
    <button class="icon-btn" aria-label="Exercise options" onclick={onmenu}><EllipsisVertical size={18} /></button>
  </header>

  {#if noteOpen}
    <textarea class="note" rows="1" placeholder="Note (seat height, grip, how it felt)" bind:value={entry.note} transition:expand
    ></textarea>
  {/if}

  <SetGrid
    sets={entry.sets}
    cardio={isCardio(ex)}
    u={exUnit(ex.id)}
    add={() => {
      const last = entry.sets.at(-1);
      entry.sets.push(newSet(isCardio(ex) ? { min: last?.min ?? null, speed: last?.speed ?? null } : { weight: last?.weight ?? null, reps: last?.reps ?? null }));
    }}
  />
</section>

<style>
  .entry {
    padding: 10px 12px 12px;
  }
  header {
    gap: 8px;
    margin-bottom: 6px;
  }
  .title {
    text-align: left;
    font-size: 16px;
    font-weight: 640;
    color: var(--accent);
    min-width: 0;
    display: flex;
    padding: 6px 0;
  }
  .note {
    margin: 0 0 8px;
    width: 100%;
    min-height: 40px;
    font-size: 13.5px;
  }
</style>
