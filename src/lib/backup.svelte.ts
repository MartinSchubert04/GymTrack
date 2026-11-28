// Exportar e importar los datos, desde Settings y desde el aviso de Home. Un solo boton de
// importar: reconoce la copia de GymTrack (JSON) o un CSV de Strong o Hevy.
import { app } from "./store.svelte";
import { backupName, importCsv, toCsv } from "./io";
import { pickFile, saveFile } from "./native";
import { applyTheme, ask, toast } from "./ui.svelte";
import type { Data, Unit } from "./types";

const DAY = 86_400_000;

async function save(name: string, text: string, type: string): Promise<boolean> {
  try {
    if (!(await saveFile(name, text, type))) return false;
    toast(`Saved ${name}`, "ok");
    return true;
  } catch (err) {
    toast(err instanceof Error ? err.message : "Couldn't save the file", "bad", 4000);
    return false;
  }
}

/** Copia completa en JSON. Anota la fecha para el aviso de Home. */
export async function exportBackup() {
  const when = Date.now();
  const data = { ...($state.snapshot(app.data) as Data), settings: { ...app.data.settings, lastBackup: when } };
  if (await save(backupName("json"), JSON.stringify(data), "application/json")) app.data.settings.lastBackup = when;
}

export const exportCsv = () => save(backupName("csv"), toCsv(app.data), "text/csv");

/** Pide el archivo y lo importa, con confirmacion. `csvUnit`: unidad de los pesos de Strong. */
export async function importData(csvUnit: Unit) {
  let file: { name: string; text: string } | null;
  try {
    file = await pickFile([".json", ".csv"]);
  } catch (err) {
    toast(err instanceof Error ? err.message : "Couldn't open the file", "bad", 4000);
    return;
  }
  if (!file) return;
  const { name, text } = file;
  try {
    if (name.toLowerCase().endsWith(".json") || text.trimStart().startsWith("{")) {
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
      return;
    }
    const exercises = app.data.exercises;
    const res = importCsv(text, exercises, csvUnit);
    const have = new Set(app.data.workouts.map((w) => `${w.start}|${w.name}`));
    const fresh = res.workouts.filter((w) => !have.has(`${w.start}|${w.name}`));
    const dupes = res.workouts.length - fresh.length;
    const ok = await ask({
      title: `Import from ${res.source === "hevy" ? "Hevy" : "Strong"}?`,
      body:
        `${fresh.length} workouts to add` +
        (dupes ? ` (${dupes} already here)` : "") +
        (res.newExercises ? `, ${res.newExercises} new exercises (check their muscles in Exercises)` : "") +
        ".",
      confirm: "Import",
    });
    if (!ok) return;
    app.data.workouts = [...app.data.workouts, ...fresh].sort((a, b) => b.start - a.start);
    toast(`Imported ${fresh.length} workouts`, "ok");
  } catch (err) {
    toast(err instanceof Error ? err.message : "Couldn't read the file", "bad", 4000);
  }
}

/** Dias desde la ultima copia (null: nunca). */
export function daysSinceBackup(): number | null {
  const t = app.data.settings.lastBackup;
  return t ? Math.floor((Date.now() - t) / DAY) : null;
}

/** El aviso de Home: hay algo que perder y la copia es vieja o no existe. */
export function backupDue(): boolean {
  if (app.data.workouts.length < 3) return false;
  const d = daysSinceBackup();
  return d == null || d >= 14;
}
