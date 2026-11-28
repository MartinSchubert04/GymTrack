<script lang="ts">
  // Elegir ejercicios: buscador, filtro por musculo y, si viene `similarTo`, primero las
  // recomendaciones (variantes y mismo musculo). Con `single` se elige uno (reemplazar).
  import { Search, Check, Plus, Sparkles } from "@lucide/svelte";
  import Sheet from "./Sheet.svelte";
  import ExerciseForm from "./ExerciseForm.svelte";
  import { app } from "../lib/store.svelte";
  import { MUSCLES, muscleLabel, EQUIPMENT } from "../lib/library";
  import { similar } from "../lib/stats";
  import type { Exercise, Muscle } from "../lib/types";

  let {
    title = "Add exercises",
    single = false,
    similarTo,
    onpick,
    onclose,
  }: {
    title?: string;
    single?: boolean;
    similarTo?: Exercise;
    onpick: (ids: string[]) => void;
    onclose: () => void;
  } = $props();

  let q = $state("");
  let muscle = $state<Muscle | "all">("all");
  let picked = $state<string[]>([]);
  let creating = $state(false);

  const used = $derived(new Set(app.data.workouts.flatMap((w) => w.entries.map((e) => e.exerciseId))));
  const equip = (id: string) => EQUIPMENT.find((e) => e.id === id)?.label ?? id;

  const recs = $derived(similarTo && !q && muscle === "all" ? similar(similarTo, app.data.exercises, used).slice(0, 8) : []);

  const list = $derived.by(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return app.data.exercises
      .filter((e) => !e.hidden && (muscle === "all" || e.muscle === muscle || e.secondary.includes(muscle)))
      .filter((e) => words.every((w) => `${e.name} ${muscleLabel(e.muscle)} ${e.equipment}`.toLowerCase().includes(w)))
      .sort((a, b) => {
        if (muscle !== "all") {
          const pa = a.muscle === muscle ? 0 : 1,
            pb = b.muscle === muscle ? 0 : 1;
          if (pa !== pb) return pa - pb;
        }
        return a.name.localeCompare(b.name);
      });
  });

  function tap(id: string) {
    if (single) {
      onpick([id]);
      return;
    }
    const i = picked.indexOf(id);
    if (i >= 0) picked.splice(i, 1);
    else picked.push(id);
  }
</script>

<Sheet {title} {onclose} tall>
  {#snippet actions()}
    <button class="btn sm ghost" onclick={() => (creating = true)}><Plus size={16} /> New</button>
  {/snippet}
  <div class="top">
    <label class="inbox">
      <Search size={17} />
      <input placeholder="Search exercises" bind:value={q} autocomplete="off" />
    </label>
    <div class="chips">
      <button class="chip" class:on={muscle === "all"} onclick={() => (muscle = "all")}>All</button>
      {#each MUSCLES as m}
        <button class="chip" class:on={muscle === m.id} onclick={() => (muscle = m.id)}>{m.label}</button>
      {/each}
    </div>
  </div>

  {#if recs.length}
    <div class="section-title"><Sparkles size={14} /> Recommended for {similarTo?.name}</div>
    <div class="card list">
      {#each recs as r}
        <button class="tap" onclick={() => tap(r.ex.id)}>
          <div class="grow">
            <div class="name">{r.ex.name}</div>
            <div class="meta faint">{r.why}</div>
          </div>
          <span class="chip {r.kind === 'variant' ? 'accent' : ''}">{r.kind === "variant" ? "Variant" : "Same muscles"}</span>
          {#if picked.includes(r.ex.id)}<span class="check pop-in"><Check size={14} /></span>{/if}
        </button>
      {/each}
    </div>
    <div class="section-title">All exercises</div>
  {/if}

  <div class="card list" class:spaced={!recs.length}>
    {#each list as e (e.id)}
      <button class="tap" onclick={() => tap(e.id)}>
        <div class="grow">
          <div class="name">{e.name}</div>
          <div class="meta faint">{muscleLabel(e.muscle)} · {equip(e.equipment)}{used.has(e.id) ? "" : " · new"}</div>
        </div>
        {#if picked.includes(e.id)}<span class="check pop-in"><Check size={14} /></span>{/if}
      </button>
    {:else}
      <div class="empty">
        <p>No exercise matches "{q}".</p>
        <button class="btn sm" onclick={() => (creating = true)}><Plus size={16} /> Create "{q}"</button>
      </div>
    {/each}
  </div>

  {#snippet footer()}
    {#if !single}
      <button class="btn primary block lg" disabled={!picked.length} onclick={() => onpick([...picked])}>
        Add {picked.length || ""} exercise{picked.length === 1 ? "" : "s"}
      </button>
    {/if}
  {/snippet}
</Sheet>

{#if creating}
  <ExerciseForm
    name={q}
    onclose={() => (creating = false)}
    onsaved={(ex) => {
      creating = false;
      tap(ex.id);
    }}
  />
{/if}

<style>
  .top {
    position: sticky;
    top: -4px;
    z-index: 2;
    display: grid;
    gap: 10px;
    padding: 4px 0 10px;
    background: inherit;
  }
  .top {
    background: var(--sidebar);
  }
  :global([data-theme="haze"]) .top,
  :global([data-theme="warp"]) .top {
    background: transparent;
  }
  .spaced {
    margin-top: 6px;
  }
  .name {
    font-weight: 560;
  }
  .meta {
    font-size: 12.5px;
    margin-top: 2px;
  }
  .check {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-ink);
    flex: none;
  }
</style>
