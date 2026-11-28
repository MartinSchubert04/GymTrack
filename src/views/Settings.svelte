<script lang="ts">
  // Ajustes: unidades, tema, descanso, barra y discos, formula del 1RM, volumen objetivo,
  // y datos. Exportar e importar van arriba de todo: es lo que hay que encontrar rapido.
  import { ArrowLeft, Download, Upload, FileSpreadsheet, Trash2, Bell, Check } from "@lucide/svelte";
  import Seg from "../components/Seg.svelte";
  import Switch from "../components/Switch.svelte";
  import { app, emptyData } from "../lib/store.svelte";
  import { fwIn, toKg, unit } from "../lib/actions.svelte";
  import { clock, int, parseNum, relDay } from "../lib/format";
  import { daysSinceBackup, exportBackup, exportCsv, importData } from "../lib/backup.svelte";
  import { isApp } from "../lib/native";
  import { canUpdate, checkUpdate, downloadUpdate, installUpdate, update } from "../lib/updater.svelte";
  import { nav } from "../lib/nav.svelte";
  import { THEMES, applyTheme, ask, toast } from "../lib/ui.svelte";
  import type { Unit } from "../lib/types";

  const s = $derived(app.data.settings);

  const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];
  const PLATES_LB = [45, 35, 25, 10, 5, 2.5, 1.25];
  const RESTS = [60, 90, 120, 150, 180, 240];

  function setUnit(u: Unit) {
    if (u === s.unit) return;
    s.unit = u;
    s.plates = u === "kg" ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
    s.barKg = u === "kg" ? 20 : toKg(45);
  }

  function togglePlate(p: number) {
    s.plates = s.plates.includes(p) ? s.plates.filter((x) => x !== p) : [...s.plates, p].sort((a, b) => b - a);
  }

  // En el APK el permiso es el de Android (plugin de notificaciones); en el navegador, el web.
  let notif = $state<NotificationPermission>(
    !isApp() && typeof Notification !== "undefined" ? Notification.permission : "default",
  );
  if (isApp())
    import("@tauri-apps/plugin-notification").then(async (n) => (notif = (await n.isPermissionGranted()) ? "granted" : "default"));
  async function askNotif() {
    if (isApp()) {
      const n = await import("@tauri-apps/plugin-notification");
      notif = await n.requestPermission();
    } else if (typeof Notification !== "undefined") notif = await Notification.requestPermission();
  }

  let csvUnit = $state<Unit>(app.data.settings.unit);
  const since = $derived(app.data.settings.lastBackup ? relDay(app.data.settings.lastBackup) : null);
  const days = $derived(app.data.settings.lastBackup ? daysSinceBackup() : null);


  async function wipe() {
    if (!(await ask({ title: "Delete all data?", body: "Workouts, routines, exercises and body weight. Export a backup first.", confirm: "Delete everything", danger: true })))
      return;
    const theme = app.data.settings.theme;
    app.replace({ ...emptyData(), settings: { ...app.data.settings, theme } });
    toast("All data deleted", "ok");
  }

  const total = $derived(app.data.workouts.reduce((n, w) => n + w.entries.reduce((m, e) => m + e.sets.length, 0), 0));
</script>

<div class="page">
  <div class="page-head">
    <button class="icon-btn" aria-label="Back" onclick={() => nav.back()}><ArrowLeft size={20} /></button>
    <h1 class="grow">Settings</h1>
  </div>

  <div class="section-title">Your data</div>
  <div class="card pad data">
    <p class="muted small summary">
      {int(app.data.workouts.length)} workouts · {int(total)} sets, stored on this phone only.
      {#if since}Last backup {since.toLowerCase()}.{:else}No backup yet.{/if}
    </p>
    {#if days == null || days >= 14}
      <p class="due small">Export a backup and keep it somewhere else (Drive, your PC): uninstalling the app deletes the data.</p>
    {/if}
    <div class="two">
      <button class="btn primary lg" onclick={exportBackup}><Download size={18} /> Export backup</button>
      <button class="btn lg" onclick={() => importData(csvUnit)}><Upload size={18} /> Import</button>
    </div>
    <p class="faint small">
      Import takes a GymTrack backup (restores everything) or a CSV exported from Strong or Hevy (adds its workouts).
    </p>
    <div class="line">
      <span class="grow small muted">Weights in Strong CSV files are in</span>
      <Seg bind:value={csvUnit} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
    </div>
    <button class="btn ghost sm csv" onclick={exportCsv}><FileSpreadsheet size={16} /> Export as CSV, one row per set</button>
  </div>

  <div class="section-title">Appearance</div>
  <div class="card pad stack">
    <div class="themes">
      {#each THEMES as t}
        <button
          class="theme"
          class:on={s.theme === t.id}
          onclick={() => {
            s.theme = t.id;
            applyTheme(t.id);
          }}
        >
          <span class="preview" data-theme={t.id}><span class="sw" style="background: {t.swatch}"></span></span>
          <span>{t.label}</span>
          {#if s.theme === t.id}<span class="picked pop-in"><Check size={12} strokeWidth={3} /></span>{/if}
        </button>
      {/each}
    </div>
  </div>

  <div class="section-title">Training</div>
  <div class="card pad stack">
    <div class="line">
      <span class="grow">Units</span>
      <Seg value={s.unit} onchange={setUnit} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
    </div>
    <div class="line">
      <span class="grow">Default rest<br /><small class="faint">Routines can set their own</small></span>
      <select class="short" bind:value={s.restDefault}>
        {#each RESTS as r}<option value={r}>{clock(r)}</option>{/each}
      </select>
    </div>
    <div class="line">
      <span class="grow">Estimated 1RM formula</span>
      <Seg bind:value={s.formula} options={[{ value: "epley", label: "Epley" }, { value: "brzycki", label: "Brzycki" }]} />
    </div>
    <div class="line">
      <span class="grow">Weekly sets per muscle<br /><small class="faint">Target range on Home</small></span>
      <input class="tiny num" inputmode="numeric" value={s.volumeMin} onchange={(e) => (s.volumeMin = Math.max(0, +e.currentTarget.value || 0))} />
      <span class="faint">–</span>
      <input
        class="tiny num"
        inputmode="numeric"
        value={s.volumeMax}
        onchange={(e) => (s.volumeMax = Math.max(s.volumeMin + 1, +e.currentTarget.value || 0))}
      />
    </div>
    <div class="line">
      <span class="grow">Vibrate on rest end and records</span>
      <Switch bind:checked={s.vibrate} />
    </div>
    <div class="line">
      <span class="grow">Rest notifications<br /><small class="faint">When the app is in the background</small></span>
      {#if notif === "granted"}<span class="chip ok">On</span>{:else if notif === "denied"}<span class="chip">Blocked</span>{:else}<button
          class="btn sm"
          onclick={askNotif}><Bell size={15} /> Allow</button
        >{/if}
    </div>
  </div>

  <div class="section-title">Bar and plates</div>
  <div class="card pad stack">
    <div class="line">
      <span class="grow">Bar weight ({unit()})</span>
      <input
        class="short num"
        inputmode="decimal"
        value={fwIn(s.barKg)}
        onchange={(e) => {
          const v = parseNum(e.currentTarget.value);
          if (v != null) s.barKg = toKg(v);
        }}
      />
    </div>
    <div>
      <div class="muted small">Plates you have ({unit()})</div>
      <div class="plates">
        {#each s.unit === "kg" ? PLATES_KG : PLATES_LB as p}
          <button class="chip" class:on={s.plates.includes(p)} onclick={() => togglePlate(p)}>{p}</button>
        {/each}
      </div>
    </div>
  </div>

  {#if canUpdate()}
    <div class="section-title">App</div>
    <div class="card pad stack">
      <div class="line">
        <span class="grow">
          GymTrack {update.current}<br />
          <small class="faint">
            {#if update.status === "checking"}Checking for updates…
            {:else if update.status === "none"}Up to date
            {:else if update.status === "available"}Version {update.latest?.version} is available
            {:else if update.status === "downloading"}Downloading {update.latest?.version} · {Math.round(update.progress * 100)}%
            {:else if update.status === "ready"}Version {update.latest?.version} downloaded
            {:else if update.status === "error"}{update.error}
            {:else}Updates come from GitHub Releases{/if}
          </small>
        </span>
        {#if update.status === "available"}
          <button class="btn sm primary" onclick={downloadUpdate}>Download</button>
        {:else if update.status === "ready"}
          <button class="btn sm primary" onclick={installUpdate}>Install</button>
        {:else}
          <button class="btn sm" disabled={update.status === "checking" || update.status === "downloading"} onclick={checkUpdate}
            >Check for updates</button
          >
        {/if}
      </div>
    </div>
  {/if}

  <div class="section-title">More</div>
  <div class="card list">
    <button class="tap danger" onclick={wipe}>
      <Trash2 size={18} />
      <div class="grow"><b>Delete all data</b></div>
    </button>
  </div>

  <p class="faint about">
    GymTrack · data stored on this device only
  </p>
</div>

<style>
  .themes {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
  }
  .theme {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 560;
    color: var(--text-2);
  }
  .preview {
    width: 100%;
    aspect-ratio: 1.3;
    border-radius: 10px;
    background: var(--bg-image), var(--bg);
    border: 1px solid var(--line-strong);
    display: grid;
    place-items: center;
    transition: box-shadow 0.15s;
  }
  .theme.on .preview {
    box-shadow: 0 0 0 2px var(--accent);
  }
  .theme.on {
    color: var(--text);
  }
  .sw {
    width: 22px;
    height: 22px;
    border-radius: 50%;
  }
  .picked {
    position: absolute;
    top: -5px;
    right: -5px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--accent-ink);
  }
  .line {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
  }
  .line small {
    font-size: 12px;
  }
  /* El texto se achica y parte en lineas; lo de la derecha mantiene su ancho. */
  .line > :global(:not(.grow)) {
    flex: none;
  }
  .short {
    width: 96px;
  }
  .tiny {
    width: 56px;
    text-align: center;
  }
  .small {
    font-size: 12.5px;
    margin-top: 2px;
  }
  .plates {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .list .tap {
    gap: 14px;
  }
  .list b {
    font-weight: 580;
  }
  .danger {
    color: var(--danger);
  }
  .data {
    display: grid;
    gap: 12px;
  }
  .data p {
    margin: 0;
    line-height: 1.5;
  }
  .summary {
    font-size: 13.5px;
  }
  .due {
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    color: var(--text);
    background: color-mix(in srgb, var(--warn) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--warn) 35%, transparent);
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .csv {
    justify-self: start;
    padding-left: 0;
    color: var(--text-2);
  }
  .about {
    font-size: 12.5px;
    text-align: center;
    margin-top: 18px;
  }
</style>
