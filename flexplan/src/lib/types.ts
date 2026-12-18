export type SportKind =
  | "run"
  | "lift"
  | "surf"
  | "ski"
  | "bike"
  | "row"
  | "rest"
  | "other";

export type RunFocus =
  | "easy"
  | "tempo"
  | "intervals"
  | "long"
  | "recovery"
  | "race-pace";

export type LiftFocus = "upper" | "lower" | "push" | "pull" | "legs" | "full";

export type Intensity = "recovery" | "easy" | "moderate" | "hard" | "key";

export type CardioSport = Extract<
  SportKind,
  "run" | "surf" | "ski" | "bike" | "row" | "other"
>;

export interface PaceZones {
  /** seconds per km */
  easy: number;
  marathon: number;
  threshold: number;
  interval: number;
  /** optional avg HR anchors when imported */
  easyHr?: number;
  thresholdHr?: number;
}

export interface FitnessBaseline {
  source: "sample" | "manual" | "garmin-csv" | "garmin-api";
  updatedAt: string;
  recent5kSeconds?: number;
  recent10kSeconds?: number;
  easyPaceSecPerKm: number;
  thresholdPaceSecPerKm: number;
  avgEasyHr?: number;
  avgHardHr?: number;
  weeklyRunMinutes?: number;
  notes?: string;
  zones: PaceZones;
}

export interface LiftExercise {
  name: string;
  sets: number;
  reps: string;
  notes?: string;
}

export interface PlannedWorkout {
  id: string;
  date: string; // YYYY-MM-DD
  kind: SportKind;
  title: string;
  description: string;
  durationMin: number;
  intensity: Intensity;
  /** original planned kind before a flex swap */
  plannedKind?: SportKind;
  runFocus?: RunFocus;
  liftFocus?: LiftFocus;
  targetPaceSecPerKm?: number;
  targetHr?: number;
  distanceKm?: number;
  exercises?: LiftExercise[];
  swapNote?: string;
  completed?: boolean;
  completedAs?: SportKind;
}

export interface WeekPreferences {
  runDays: number; // 3-4
  liftDays: number; // 2-3
  liftSplit: "upper-lower" | "push-pull-legs";
  longRunDay: 5 | 6; // Sat=5 or Sun=6 in Mon=0 week index
  protectLongRun: boolean;
  preferWeekendLongSessions: boolean;
}

export interface AppState {
  version: 1;
  preferences: WeekPreferences;
  baseline: FitnessBaseline;
  workouts: PlannedWorkout[];
  weekStart: string; // ISO date of Monday
}

export const DEFAULT_PREFERENCES: WeekPreferences = {
  runDays: 4,
  liftDays: 2,
  liftSplit: "upper-lower",
  longRunDay: 5,
  protectLongRun: true,
  preferWeekendLongSessions: true,
};

export const SPORT_LABELS: Record<SportKind, string> = {
  run: "Run",
  lift: "Lift",
  surf: "Surf",
  ski: "Ski",
  bike: "Bike",
  row: "Row",
  rest: "Rest",
  other: "Other",
};

export const CARDIO_SWAPS: CardioSport[] = [
  "run",
  "surf",
  "ski",
  "bike",
  "row",
  "other",
];
