<script lang="ts">
  // Las rutinas guardadas (desde el engranaje): cual se ve en Home, y para cada una usarla,
  // cambiarle el nombre, guardar una copia o borrarla. Todo se guarda solo; la copia sirve para
  // probar cambios sin perder la original. Borrar una rutina no toca el historial.
  import { ArrowLeft, Check, Copy, EllipsisVertical, House, ListPlus, Trash2 } from "@lucide/svelte";
  import Sheet from "../components/Sheet.svelte";
  import { app } from "../lib/store.svelte";
  import { copyProgram, deleteProgram, newProgram, programs, renameProgram } from "../lib/routines.svelte";
  import { nav } from "../lib/nav.svelte";
  import { ask, toast } from "../lib/ui.svelte";

  const list = $derived(programs());

  /** La rutina abierta en la hoja de opciones, y el nombre que se esta escribiendo. */
  let open = $state<string | null>(null);
  let name = $state("");
  const days = $derived(list.find((p) => p.name === open)?.days ?? []);

  function options(p: string) {
    open = p;
    name = p;
  }

  function rename() {
    if (open && renameProgram(open, name)) open = name.trim() || open;
    else name = open ?? "";
  }

  function use(p: string) {
    app.data.program = p;
    toast(`${p} is on Home`, "ok");
  }

  function copy(p: string) {
    toast(`Saved as ${copyProgram(p)}`, "ok");
  }

  async function remove(p: string, n: number) {
    if (
      n &&
      !(await ask({ title: `Delete ${p}?`, body: `Its ${n} day${n === 1 ? "" : "s"} go away. Past workouts stay in History.`, confirm: "Delete", danger: true }))
    )
      return;
    deleteProgram(p);
  }
</script>

<div class="page">
  <div class="page-head">
    <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
    <h1 class="grow">Routines</h1>
  </div>

  <p class="muted small intro">Every change saves on its own. Home shows the routine in use; save a copy to try changes and keep the original.</p>

  <div class="card list">
    {#each list as p (p.name)}
      {@const using = p.name === app.data.program}
      <div class="row item">
        <button class="tap grow" onclick={() => use(p.name)}>
          <span class="grow text">
            <span class="name ellipsis">{p.name}</span>
            <span class="sub ellipsis">
              {#if p.days.length}{p.days.map((d) => d.name).join(" · ")}{:else}No days yet{/if}
            </span>
          </span>
          {#if using}<span class="using"><Check size={14} strokeWidth={3} /> In use</span>{/if}
        </button>
        <button class="icon-btn" aria-label="Options for {p.name}" onclick={() => options(p.name)}><EllipsisVertical size={18} /></button>
      </div>
    {/each}
  </div>

  <div class="two">
    <button class="btn primary lg" onclick={() => copy(app.data.program)}><Copy size={18} /> Save a copy</button>
    <button
      class="btn lg"
      onclick={() => {
        newProgram();
        nav.go("home");
      }}><ListPlus size={18} /> New routine</button
    >
  </div>
</div>

{#if open}
  {@const p = open}
  <Sheet title={p} onclose={() => (open = null)}>
    <label class="field">
      Name
      <input bind:value={name} enterkeyhint="done" onblur={rename} onkeydown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </label>
    <div class="card list menu">
      <button
        class="tap"
        disabled={p === app.data.program}
        onclick={() => {
          use(p);
          nav.back();
        }}><House size={18} /> <span class="grow">Use on Home</span></button
      >
      <button
        class="tap"
        onclick={() => {
          copy(p);
          nav.back();
        }}><Copy size={18} /> <span class="grow">Save a copy</span></button
      >
      <button
        class="tap danger"
        onclick={async () => {
          const n = days.length;
          nav.back();
          await remove(p, n);
        }}><Trash2 size={18} /> <span class="grow">Delete routine</span></button
      >
    </div>
  </Sheet>
{/if}

<style>
  .intro {
    margin: -6px 0 14px;
    line-height: 1.45;
  }
  .item {
    gap: 0;
    padding-right: 6px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-weight: 600;
  }
  .sub {
    font-size: 12.5px;
    color: var(--text-3);
  }
  .using {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex: none;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--accent);
  }
  .icon-btn {
    width: 36px;
    height: 36px;
    color: var(--text-3);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 14px;
  }
  .field {
    margin-bottom: 14px;
  }
</style>
