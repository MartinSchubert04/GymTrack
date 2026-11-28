<script lang="ts">
  // Icono del equipo de un ejercicio (barra, mancuerna, Smith, maquina, polea, peso corporal),
  // para reconocerlo de un vistazo al lado del nombre. Trazo de 2 px como los de Lucide.
  import { PersonStanding } from "@lucide/svelte";
  import { EQUIPMENT } from "../lib/library";
  import type { Equipment } from "../lib/types";

  let { equipment, size = 20 }: { equipment: Equipment; size?: number } = $props();
  const label = $derived(EQUIPMENT.find((e) => e.id === equipment)?.label ?? equipment);
</script>

<span class="eq" title={label} aria-label={label} role="img">
  {#if equipment === "bodyweight"}
    <PersonStanding {size} strokeWidth={2} />
  {:else}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      {#if equipment === "barbell"}
        <!-- barra larga con dos discos grandes por lado -->
        <path d="M1 12h22" />
        <path d="M5 6v12M8 8v8M19 6v12M16 8v8" />
      {:else if equipment === "dumbbell"}
        <!-- barra corta con un disco por lado -->
        <path d="M8 12h8" />
        <path d="M6 8v8M3.5 10v4M18 8v8M20.5 10v4" />
      {:else if equipment === "smith"}
        <!-- barra entre dos guias -->
        <path d="M3 2v20M21 2v20" />
        <path d="M3 12h18M7 8v8M17 8v8" />
      {:else if equipment === "machine"}
        <!-- pila de placas con el perno -->
        <rect x="6" y="9" width="12" height="13" rx="1.5" />
        <path d="M6 13.5h12M6 17.5h12M12 2v9" />
      {:else if equipment === "cable"}
        <!-- polea, cable y manija -->
        <circle cx="12" cy="5" r="3" />
        <path d="M12 8v10M8 18h8M8 18v2M16 18v2" />
      {:else}
        <circle cx="12" cy="12" r="4" />
      {/if}
    </svg>
  {/if}
</span>

<style>
  .eq {
    display: inline-grid;
    place-items: center;
    flex: none;
    color: var(--text-2);
  }
</style>
