<script lang="ts">
  // Ajustes: unidades, tema, descanso, barra y discos, formula del 1RM, volumen objetivo,
  // y datos (copia de seguridad, CSV, importar de Strong / Hevy, ejemplo, borrar).
  import { ArrowLeft, Download, Upload, FileSpreadsheet, Sparkles, Trash2, Bell, Check } from "@lucide/svelte";
  import Seg from "../components/Seg.svelte";
  import Switch from "../components/Switch.svelte";
  import { app, emptyData } from "../lib/store.svelte";
  import { fwIn, toKg, unit } from "../lib/actions.svelte";
  import { clock, parseNum } from "../lib/format";
  import { backupName, download, importCsv, toCsv } from "../lib/io";
  import { demoData } from "../lib/demo";
  import { nav } from "../lib/nav.svelte";
  import { THEMES, applyTheme, ask, toast } from "../lib/ui.svelte";
  import type { Data, Unit } from "../lib/types";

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

  let notif = $state(typeof Notification !== "undefined" ? Notification.permission : "denied");
  async function askNotif() {
    if (typeof Notification === "undefined") return;
    notif = await Notification.requestPermission();
  }

  let fileIn: HTMLInputElement;
  let csvUnit = $state<Unit>(app.data.settings.unit);
  async function onFile(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    (e.currentTarget as HTMLInputElement).value = "";
    if (!file) return;
    const text = await file.text();
    try {
      if (file.name.endsWith(".json") || text.trimStart().startsWith("{")) {
        const d = JSON.parse(text) as Partial<Data>;
        if (!Array.isArray(d.workouts)) throw new Error("Not a GymTrack backup");
        const ok = await ask({
          title: "Restore backup?",
          body: `It has ${d.workouts.length} workouts. Your current data is replaced.`,
          confirm: "Restore",
          danger: true,
        });
        if (!ok) return;
        app.replace(d);
        applyTheme(app.data.settings.theme);
        toast("Backup restored", "ok");
      } else {
        const exercises = app.data.exercises;
        const res = importCsv(text, exercises, csvUnit);
        const have = new Set(app.data.workouts.map((w) => `${w.start}|${w.name}`));
        const fresh = res.workouts.filter((w) => !have.has(`${w.start}|${w.name}`));
        const ok = await ask({
          title: `Import from ${res.source === "hevy" ? "Hevy" : "Strong"}?`,
          body: `${fresh.length} workouts to add${res.workouts.length - fresh.length ? ` (${res.workouts.length - fresh.length} already here)` : ""}${res.newExercises ? `, ${res.newExercises} new exercises (check their muscles in Exercises)` : ""}.`,
          confirm: "Import",
        });
        if (!ok) return;
        app.data.workouts = [...app.data.workouts, ...fresh].sort((a, b) => b.start - a.start);
        toast(`Imported ${fresh.length} workouts`, "ok");
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't read the file", "bad", 4000);
    }
  }

  async function loadDemo() {
    if (app.data.workouts.length && !(await ask({ title: "Load sample data?", body: "Your workouts and body weight are replaced.", confirm: "Load", danger: true })))
      return;
    const d = demoData();
    app.data.workouts = d.workouts;
    app.data.body = d.body;
    toast(`Loaded ${d.workouts.length} sample workouts`, "ok");
  }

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

  <div class="section-title">Appearance</div>
  <div class="card pad stack">
    <div class="themes">
      {#each THEMES as t}
        <button
          class="theme"
          class:on={s.theme === t.id}
          data-theme={t.id}
          onclick={() => {
            s.theme = t.id;
            applyTheme(t.id);
          }}
        >
          <span class="preview"><span class="sw" style="background: {t.swatch}"></span></span>
          <span>{t.label}</span>
          {#if s.theme === t.id}<span class="ok pop-in"><Check size={12} strokeWidth={3} /></span>{/if}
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

  <div class="section-title">Data</div>
  <div class="card list">
    <button class="tap" onclick={() => download(backupName("json"), JSON.stringify($state.snapshot(app.data)))}>
      <Download size={18} />
      <div class="grow"><b>Export backup</b><div class="faint small">Everything, as JSON. Restore it from Import.</div></div>
    </button>
    <button class="tap" onclick={() => download(backupName("csv"), toCsv(app.data), "text/csv")}>
      <FileSpreadsheet size={18} />
      <div class="grow"><b>Export CSV</b><div class="faint small">One row per set, for spreadsheets.</div></div>
    </button>
    <button class="tap" onclick={() => fileIn.click()}>
      <Upload size={18} />
      <div class="grow"><b>Import</b><div class="faint small">A GymTrack backup, or a CSV exported from Strong or Hevy.</div></div>
    </button>
    <div class="tap">
      <span class="grow faint small">Weights in Strong CSV files are in</span>
      <Seg bind:value={csvUnit} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
    </div>
    <button class="tap" onclick={loadDemo}>
      <Sparkles size={18} />
      <div class="grow"><b>Load sample data</b><div class="faint small">16 weeks of Upper / Lower, to try the charts.</div></div>
    </button>
    <button class="tap danger" onclick={wipe}>
      <Trash2 size={18} />
      <div class="grow"><b>Delete all data</b></div>
    </button>
  </div>
  <input bind:this={fileIn} type="file" accept=".json,.csv,application/json,text/csv" hidden onchange={onFile} />

  <p class="faint about">
    {app.data.workouts.length} workouts · {total} sets · stored on this device only. Export a backup now and then.
  </p>
</div>

<style>
  .themes {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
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
  .ok {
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
  .about {
    font-size: 12.5px;
    text-align: center;
    margin-top: 18px;
  }
</style>
