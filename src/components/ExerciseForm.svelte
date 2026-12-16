<script lang="ts">
  // Crear o editar un ejercicio: nombre, musculo principal, secundarios, equipo y patron de
  // movimiento (el patron es lo que usa la recomendacion de variantes). Con Cardio como musculo
  // no hay patron ni secundarios: se anota en minutos y velocidad. La unidad es opcional: un
  // ejercicio puede anotarse en lb (o mph) aunque Settings diga kg, o al reves; lo guardado sigue
  // en kg.
  import Seg from "./Seg.svelte";
  import Sheet from "./Sheet.svelte";
  import { app, uid } from "../lib/store.svelte";
  import { EQUIPMENT, MUSCLES, PATTERNS, STRENGTH_MUSCLES } from "../lib/library";
  import { ask, toast } from "../lib/ui.svelte";
  import { speedU, unit } from "../lib/actions.svelte";
  import type { Equipment, Exercise, Muscle, Pattern, Unit } from "../lib/types";

  let {
    exercise,
    name: initialName = "",
    onclose,
    onsaved,
  }: { exercise?: Exercise; name?: string; onclose: () => void; onsaved?: (e: Exercise) => void } = $props();

  // svelte-ignore state_referenced_locally
  let name = $state(exercise?.name ?? initialName);
  // svelte-ignore state_referenced_locally
  let muscle = $state<Muscle>(exercise?.muscle ?? "chest");
  // svelte-ignore state_referenced_locally
  let secondary = $state<Muscle[]>([...(exercise?.secondary ?? [])]);
  // svelte-ignore state_referenced_locally
  let equipment = $state<Equipment>(exercise?.equipment ?? "barbell");
  // svelte-ignore state_referenced_locally
  let chosen = $state<Pattern>(exercise?.pattern ?? "other");
  // svelte-ignore state_referenced_locally
  let own = $state<Unit | "default">(exercise?.unit ?? "default");

  const usedIn = $derived(
    exercise ? app.data.workouts.filter((w) => w.entries.some((e) => e.exerciseId === exercise.id)).length : 0,
  );

  function save() {
    const n = name.trim();
    if (!n) return;
    const cardio = muscle === "cardio";
    const sec = cardio ? [] : secondary.filter((m) => m !== muscle);
    const pattern: Pattern = cardio ? "cardio" : chosen === "cardio" ? "other" : chosen;
    const u = own === "default" ? undefined : own;
    if (exercise) {
      const ex = app.data.exercises.find((e) => e.id === exercise.id)!;
      Object.assign(ex, { name: n, muscle, secondary: sec, equipment, pattern });
      if (u) ex.unit = u;
      else delete ex.unit;
      toast("Exercise saved", "ok");
      onsaved?.(ex);
    } else {
      const ex: Exercise = { id: `c-${uid()}`, name: n, muscle, secondary: sec, equipment, pattern, custom: true, ...(u && { unit: u }) };
      app.data.exercises.push(ex);
      toast(`${n} created`, "ok");
      onsaved?.(ex);
    }
    onclose();
  }

  async function remove() {
    if (!exercise) return;
    if (usedIn) {
      const ok = await ask({
        title: `Hide ${exercise.name}?`,
        body: `It's in ${usedIn} workout${usedIn === 1 ? "" : "s"}, so its history stays. It won't show up when adding exercises.`,
        confirm: "Hide",
      });
      if (!ok) return;
      app.data.exercises.find((e) => e.id === exercise.id)!.hidden = true;
    } else {
      const ok = await ask({ title: `Delete ${exercise.name}?`, confirm: "Delete", danger: true });
      if (!ok) return;
      app.data.exercises = app.data.exercises.filter((e) => e.id !== exercise.id);
    }
    onclose();
  }

  function toggle(m: Muscle) {
    const i = secondary.indexOf(m);
    if (i >= 0) secondary.splice(i, 1);
    else secondary.push(m);
  }
</script>

<Sheet title={exercise ? "Edit exercise" : "New exercise"} {onclose}>
  <div class="stack">
    <label class="field">
      Name
      <input bind:value={name} placeholder="e.g. Incline Smith Press" autocomplete="off" />
      <span class="hint">Use the English name so recommendations and imports match it.</span>
    </label>
    <div class="grid2">
      <label class="field">
        Main muscle
        <select bind:value={muscle}>
          {#each MUSCLES as m}<option value={m.id}>{m.label}</option>{/each}
        </select>
      </label>
      <label class="field">
        Equipment
        <select bind:value={equipment}>
          {#each EQUIPMENT as e}<option value={e.id}>{e.label}</option>{/each}
        </select>
      </label>
    </div>
    {#if muscle === "cardio"}
      <div class="field"><span class="hint">Cardio is logged in minutes and speed instead of reps and weight.</span></div>
    {:else}
      <label class="field">
        Movement pattern
        <select bind:value={chosen}>
          {#each PATTERNS.filter((p) => p.id !== "cardio") as p}<option value={p.id}>{p.label}</option>{/each}
        </select>
        <span class="hint">Exercises with the same pattern are suggested as variants of each other.</span>
      </label>
      <div class="field">
        Secondary muscles
        <div class="wrap">
          {#each STRENGTH_MUSCLES.filter((m) => m.id !== muscle) as m}
            <button class="chip" class:on={secondary.includes(m.id)} onclick={() => toggle(m.id)}>{m.label}</button>
          {/each}
        </div>
        <span class="hint">They count as half a set in weekly volume.</span>
      </div>
    {/if}
    <div class="field">
      {muscle === "cardio" ? "Speed in" : "Weight in"}
      <Seg
        bind:value={own}
        options={muscle === "cardio"
          ? [
              { value: "default", label: `Default (${speedU()})` },
              { value: "kg", label: "km/h" },
              { value: "lb", label: "mph" },
            ]
          : [
              { value: "default", label: `Default (${unit()})` },
              { value: "kg", label: "kg" },
              { value: "lb", label: "lb" },
            ]}
      />
      <span class="hint">Only for this exercise. Default follows Settings. What you logged stays the same, just shown in the new unit.</span>
    </div>
  </div>
  {#snippet footer()}
    {#if exercise}
      <button class="btn danger" onclick={remove}>{usedIn ? "Hide" : "Delete"}</button>
    {/if}
    <span class="grow"></span>
    <button class="btn" onclick={onclose}>Cancel</button>
    <button class="btn primary" disabled={!name.trim()} onclick={save}>Save</button>
  {/snippet}
</Sheet>

<style>
  .wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
