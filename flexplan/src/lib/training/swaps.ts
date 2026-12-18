import type {
  CardioSport,
  Intensity,
  PlannedWorkout,
  SportKind,
} from "@/lib/types";
import { SPORT_LABELS } from "@/lib/types";

/**
 * Equivalence guidance: how to keep the training stimulus when flexing
 * a planned cardio session into another sport.
 */
export interface SwapGuidance {
  sport: CardioSport;
  durationMin: number;
  guidance: string;
  intensity: Intensity;
  allowed: boolean;
  reason?: string;
}

const INTENSITY_RANK: Record<Intensity, number> = {
  recovery: 0,
  easy: 1,
  moderate: 2,
  hard: 3,
  key: 4,
};

export function canSwapWorkout(
  workout: PlannedWorkout,
  protectLongRun: boolean,
): { ok: boolean; reason?: string } {
  if (workout.kind === "rest" || workout.kind === "lift") {
    return { ok: false, reason: "Only cardio sessions can be flexed into other cardio sports." };
  }
  if (protectLongRun && workout.runFocus === "long") {
    return {
      ok: false,
      reason: "Long run is protected. Turn off “Protect Saturday long run” in settings to allow a swap.",
    };
  }
  if (
    workout.kind === "run" &&
    (workout.runFocus === "intervals" || workout.runFocus === "tempo")
  ) {
    return {
      ok: true,
      reason: "Quality run — prefer a hard effort in the substitute sport, or move this session.",
    };
  }
  return { ok: true };
}

export function suggestSwaps(workout: PlannedWorkout): SwapGuidance[] {
  const base = workout.durationMin;
  const intensity = workout.intensity;
  const sports: CardioSport[] = ["surf", "ski", "bike", "row", "run", "other"];

  return sports
    .filter((s) => s !== workout.kind)
    .map((sport) => {
      const durationMin = equivalentDuration(sport, base, intensity);
      return {
        sport,
        durationMin,
        intensity: mapIntensity(sport, intensity),
        guidance: guidanceCopy(sport, intensity, durationMin, workout),
        allowed: true,
      };
    });
}

function equivalentDuration(
  sport: CardioSport,
  runMinutes: number,
  intensity: Intensity,
): number {
  // Rough aerobic load matching — not perfect, good enough for flex weeks.
  const multipliers: Record<CardioSport, number> = {
    run: 1,
    row: 1.05,
    bike: 1.35,
    surf: 1.25,
    ski: 1.15,
    other: 1.1,
  };
  let mins = Math.round(runMinutes * multipliers[sport]);
  if (intensity === "key" || intensity === "hard") {
    mins = Math.round(mins * 0.9);
  }
  return Math.min(180, Math.max(30, mins));
}

function mapIntensity(sport: CardioSport, intensity: Intensity): Intensity {
  if (sport === "surf" && INTENSITY_RANK[intensity] >= 3) {
    return "moderate"; // surf is bursty; don't fake tempo intervals
  }
  return intensity;
}

function guidanceCopy(
  sport: CardioSport,
  intensity: Intensity,
  durationMin: number,
  original: PlannedWorkout,
): string {
  const originalLabel = SPORT_LABELS[original.kind];
  switch (sport) {
    case "surf":
      return `~${durationMin} min in the water (including paddling). Keep it continuous enough to replace ${originalLabel.toLowerCase()} aerobic work — prioritize paddling volume over waiting for sets if this is a fitness swap.`;
    case "ski":
      return `~${durationMin} min skiing. Favor steady touring / longer runs over short park laps so the stimulus matches your planned ${intensity} session.`;
    case "bike":
      return `~${durationMin} min ride. ${intensity === "hard" || intensity === "key" ? "Include 2–4 harder efforts (3–5 min) with easy spinning between." : "Keep it conversational / Zone 2."}`;
    case "row":
      return `~${durationMin} min erg or water row. Match effort feel to the planned run; use stroke rate, not watch pace.`;
    case "run":
      return `Return to the planned run stimulus (${original.title}).`;
    case "other":
      return `~${durationMin} min of mixed cardio at a similar effort. Log what you did in the notes.`;
  }
}

export function applySwap(
  workout: PlannedWorkout,
  sport: CardioSport,
  protectLongRun: boolean,
): PlannedWorkout {
  const gate = canSwapWorkout(workout, protectLongRun);
  if (!gate.ok && workout.runFocus === "long") {
    throw new Error(gate.reason);
  }

  const swap = suggestSwaps(workout).find((s) => s.sport === sport);
  if (!swap) throw new Error("Unsupported swap");

  const plannedKind = workout.plannedKind ?? workout.kind;

  return {
    ...workout,
    kind: sport,
    plannedKind,
    title: swappedTitle(sport, workout),
    description: swap.guidance,
    durationMin: swap.durationMin,
    intensity: swap.intensity,
    swapNote: `Flexed from ${SPORT_LABELS[plannedKind]} → ${SPORT_LABELS[sport]}`,
    // Clear run-specific targets when leaving run
    targetPaceSecPerKm: sport === "run" ? workout.targetPaceSecPerKm : undefined,
    targetHr: sport === "run" ? workout.targetHr : undefined,
    distanceKm: sport === "run" ? workout.distanceKm : undefined,
    runFocus: sport === "run" ? workout.runFocus : undefined,
  };
}

function swappedTitle(sport: CardioSport, original: PlannedWorkout): string {
  if (sport === "run" && original.plannedKind === "run") {
    return original.title.replace(/^Flexed:\s*/i, "");
  }
  return `${SPORT_LABELS[sport]} (flex)`;
}

export function markCompleted(
  workout: PlannedWorkout,
  completedAs?: SportKind,
): PlannedWorkout {
  return {
    ...workout,
    completed: true,
    completedAs: completedAs ?? workout.kind,
  };
}
