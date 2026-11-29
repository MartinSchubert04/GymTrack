<script lang="ts">
  // Icono del equipo de un ejercicio (barra, mancuerna, Smith, maquina, polea, peso corporal),
  // para reconocerlo de un vistazo al lado del nombre. Trazo de 2 px como los de Lucide, salvo
  // la barra, la mancuerna y la polea, que son siluetas rellenas.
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
        <!-- silueta rellena: barra fina, tope, tres discos de mayor a menor y la punta de la manga -->
        <path
          fill="currentColor"
          stroke="none"
          d="M0 11h1.8v2H0zM1.8 8.2h1.5v7.6H1.8zM3.9 6.3h1.5v11.4H3.9zM6 4.5h1.6v15H6zM7.6 10.9h.9v2.2h-.9zM8.5 11.35h7v1.3h-7zM15.5 10.9h.9v2.2h-.9zM16.4 4.5H18v15h-1.6zM18.6 6.3h1.5v11.4h-1.5zM20.7 8.2h1.5v7.6h-1.5zM22.2 11H24v2h-1.8z"
        />
      {:else if equipment === "dumbbell"}
        <!-- mancuerna fija de cabezas redondas, en 3/4: la cabeza de adelante muestra su cara con el borde -->
        <g fill="currentColor" stroke="none" fill-rule="evenodd" transform="rotate(-22 12 12)">
          <path d="M4.4 4h2.6a2.8 8 0 0 1 0 16H4.4a2.8 8 0 0 1 0-16z M4.4 6.8a1.6 5.2 0 1 0 0.001 0z M4.4 8a0.9 4 0 1 0 0.001 0z" />
          <path d="M9.6 10.5h6v3h-6z" />
          <path d="M17.2 5.4h2.1a2.4 6.6 0 0 1 0 13.2h-2.1a2.4 6.6 0 0 1 0-13.2z" />
        </g>
      {:else if equipment === "smith"}
        <!-- barra entre dos guias -->
        <path d="M3 2v20M21 2v20" />
        <path d="M3 12h18M7 8v8M17 8v8" />
      {:else if equipment === "machine"}
        <!-- pila de placas con el perno -->
        <rect x="6" y="9" width="12" height="13" rx="1.5" />
        <path d="M6 13.5h12M6 17.5h12M12 2v9" />
      {:else if equipment === "cable"}
        <!-- silueta rellena: soporte arriba, rueda con el eje en U y el cable bajando por los dos lados -->
        <g fill="currentColor" stroke="none" fill-rule="evenodd">
          <path d="M10 0.5h4V7h-4z" />
          <path d="M12 4a6 6 0 1 1 0 12a6 6 0 1 1 0-12z M9.2 8.2v2a2.8 2.8 0 0 0 5.6 0v-2h-1.3v2a1.5 1.5 0 0 1-3 0v-2z" />
          <path d="M6 10h1.3v13.5H6zM16.7 10H18v8h-1.3z" />
        </g>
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
