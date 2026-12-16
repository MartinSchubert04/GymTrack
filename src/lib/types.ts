// Modelo de datos. Todo peso se guarda en kg y toda velocidad en km/h; la unidad elegida solo
// cambia como se muestra. Los ejercicios de cardio (musculo "cardio") se anotan en minutos y
// velocidad en vez de reps y peso.

export type Muscle =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "abs"
  | "cardio";

export type Equipment = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight" | "smith" | "other";

/** Patron de movimiento: dos ejercicios con el mismo patron son variantes entre si. */
export type Pattern =
  | "horizontal-press"
  | "incline-press"
  | "vertical-press"
  | "fly"
  | "vertical-pull"
  | "horizontal-pull"
  | "pullover"
  | "hinge"
  | "squat"
  | "lunge"
  | "knee-extension"
  | "knee-flexion"
  | "hip-extension"
  | "hip-abduction"
  | "lateral-raise"
  | "rear-delt"
  | "curl"
  | "triceps-extension"
  | "calf-raise"
  | "core"
  | "wrist"
  | "cardio"
  | "other";

export interface Exercise {
  id: string;
  name: string;
  muscle: Muscle;
  /** Musculos que trabajan de secundarios: cuentan medio set en el volumen semanal. */
  secondary: Muscle[];
  equipment: Equipment;
  pattern: Pattern;
  custom?: boolean;
  /** Ejercicios ocultos no aparecen en el selector (los de la biblioteca no se borran). */
  hidden?: boolean;
  /** Unidad propia para anotar y ver este ejercicio (sin ella, la de Settings). Se guarda igual en kg. */
  unit?: Unit;
}

/** warmup no cuenta para records ni volumen. */
export type SetKind = "warmup" | "normal" | "drop" | "failure";

export interface WorkSet {
  id: string;
  kind: SetKind;
  weight: number | null;
  reps: number | null;
  rir: number | null;
  done: boolean;
  /** Cardio: minutos y velocidad (km/h). En los de fuerza no estan. */
  min?: number | null;
  speed?: number | null;
}

export interface Entry {
  id: string;
  exerciseId: string;
  note: string;
  sets: WorkSet[];
}

export interface Workout {
  id: string;
  name: string;
  /** ms desde epoch: cuando se anoto el dia por primera vez. */
  start: number;
  /** Ultima vez que se actualizo desde la rutina. */
  end: number | null;
  routineId: string | null;
  note: string;
  entries: Entry[];
}

/** Un set de la rutina: lo que se hizo (o se va a hacer) la proxima vez. Peso en kg. */
export interface PlanSet {
  weight: number | null;
  reps: number | null;
  /** Cardio: minutos y velocidad (km/h). */
  min?: number | null;
  speed?: number | null;
}

export interface RoutineItem {
  id: string;
  exerciseId: string;
  sets: PlanSet[];
  /** Dia (YYYY-MM-DD) en que se marco como no hecho: ese dia no entra al historial. */
  skip?: string;
}

export interface Routine {
  id: string;
  name: string;
  /** Agrupa rutinas de un mismo programa (Upper / Lower, PPL). */
  program: string;
  items: RoutineItem[];
  /** El entrenamiento del historial que se anoto hoy desde este dia (se actualiza al editar). */
  log?: { date: string; workoutId: string };
}

export interface BodyEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  weight: number;
}

export type Unit = "kg" | "lb";
export type Theme = "default" | "haze" | "warp" | "paper" | "neovim";
export type Formula = "epley" | "brzycki";

export interface Settings {
  unit: Unit;
  theme: Theme;
  barKg: number;
  /** Discos disponibles por lado, en la unidad elegida. */
  plates: number[];
  formula: Formula;
  /** Sets semanales por musculo: rango recomendado. */
  volumeMin: number;
  volumeMax: number;
  /** Ultima copia exportada (ms), para el aviso de Home. */
  lastBackup?: number;
}

export interface Data {
  version: number;
  exercises: Exercise[];
  workouts: Workout[];
  routines: Routine[];
  /** La rutina (programa) que se ve en Home: sus dias son los que tienen este `program`. */
  program: string;
  body: BodyEntry[];
  settings: Settings;
}
