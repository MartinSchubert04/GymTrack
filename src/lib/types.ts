// Modelo de datos. Todo peso se guarda en kg; la unidad elegida solo cambia como se muestra.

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
  | "abs";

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
}

export interface Entry {
  id: string;
  exerciseId: string;
  note: string;
  sets: WorkSet[];
  /** Objetivo que vino de la rutina, para sugerir la carga. */
  target?: { repMin: number; repMax: number; rir: number | null; rest: number };
}

export interface Workout {
  id: string;
  name: string;
  /** ms desde epoch. */
  start: number;
  end: number | null;
  routineId: string | null;
  note: string;
  entries: Entry[];
}

export interface RoutineItem {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  rir: number | null;
  /** Descanso en segundos. */
  rest: number;
}

export interface Routine {
  id: string;
  name: string;
  /** Agrupa rutinas de un mismo programa (Upper / Lower, PPL). */
  program: string;
  items: RoutineItem[];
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
  restDefault: number;
  barKg: number;
  /** Discos disponibles por lado, en la unidad elegida. */
  plates: number[];
  formula: Formula;
  /** Sets semanales por musculo: rango recomendado. */
  volumeMin: number;
  volumeMax: number;
  vibrate: boolean;
  /** Ultima copia exportada (ms), para el aviso de Home. */
  lastBackup?: number;
}

export interface Data {
  version: number;
  exercises: Exercise[];
  workouts: Workout[];
  routines: Routine[];
  body: BodyEntry[];
  settings: Settings;
  /** Entrenamiento en curso (no esta en workouts hasta terminarlo). */
  active: Workout | null;
}
