import { addDays, formatDistance, milesToKm, toISODate } from "@/lib/utils";
import type {
  FitnessBaseline,
  LiftFocus,
  PlannedWorkout,
  WeekPreferences,
} from "@/lib/types";
import { exercisesForFocus, liftSessionMeta } from "@/lib/training/lifting";

let idCounter = 0;
function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

/**
 * Build a Mon–Sun plan oriented around 10k → half-marathon endurance,
 * with upper/lower or PPL lifting and a protected weekend long run.
 */
export function generateWeek(
  weekStart: Date,
  prefs: WeekPreferences,
  baseline: FitnessBaseline,
): PlannedWorkout[] {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const slots: Array<PlannedWorkout | null> = Array(7).fill(null);
  const scale = volumeScale(baseline);

  // 1) Long run on preferred weekend day
  const longIdx = prefs.longRunDay;
  slots[longIdx] = makeLongRun(days[longIdx], baseline, scale);

  // 2) Quality mid-week run (Tue preferred)
  const qualityIdx = 1;
  slots[qualityIdx] = makeQualityRun(
    days[qualityIdx],
    baseline,
    prefs.runDays,
    scale,
  );

  // 3) Remaining easy/recovery runs
  const runTargets = Math.min(4, Math.max(3, prefs.runDays));
  const preferredEasy = [3, 6, 0, 2]; // Thu, Sun, Mon, Wed
  let runsPlaced = 2;
  for (const idx of preferredEasy) {
    if (runsPlaced >= runTargets) break;
    if (slots[idx]) continue;
    slots[idx] = makeEasyRun(
      days[idx],
      baseline,
      runsPlaced === 2 && runTargets >= 4,
      scale,
    );
    runsPlaced += 1;
  }

  // 4) Lifting around runs — avoid day before long run when possible
  const liftCount = Math.min(3, Math.max(2, prefs.liftDays));
  const liftPlan = liftSchedule(prefs, liftCount);
  for (const { dayIndex, focus } of liftPlan) {
    if (slots[dayIndex]?.kind === "run" && slots[dayIndex]?.runFocus === "long") {
      continue;
    }
    // Prefer empty days; otherwise allow doubles only on easy-run days
    if (!slots[dayIndex]) {
      slots[dayIndex] = makeLift(days[dayIndex], focus);
    } else if (
      slots[dayIndex]?.kind === "run" &&
      (slots[dayIndex]?.intensity === "easy" ||
        slots[dayIndex]?.intensity === "recovery")
    ) {
      // Shift lift to nearest empty weekday
      const alt = findEmptyWeekday(slots, dayIndex);
      if (alt !== null) {
        slots[alt] = makeLift(days[alt], focus);
      }
    } else {
      const alt = findEmptyWeekday(slots, dayIndex);
      if (alt !== null) slots[alt] = makeLift(days[alt], focus);
    }
  }

  // Ensure lift count
  let lifts = slots.filter((s) => s?.kind === "lift").length;
  const focusCycle = liftFocusCycle(prefs);
  let focusPtr = lifts;
  while (lifts < liftCount) {
    const alt = findEmptyWeekday(slots, 0);
    if (alt === null) break;
    slots[alt] = makeLift(days[alt], focusCycle[focusPtr % focusCycle.length]);
    lifts += 1;
    focusPtr += 1;
  }

  // 5) Fill remaining with rest
  for (let i = 0; i < 7; i++) {
    if (!slots[i]) {
      slots[i] = makeRest(days[i]);
    }
  }

  // Guarantee ≥1 rest day: if somehow full, convert a weekday easy day
  const restCount = slots.filter((s) => s?.kind === "rest").length;
  if (restCount === 0) {
    const victim = [2, 4, 0].find((i) => slots[i]?.kind === "run" && slots[i]?.runFocus !== "long");
    if (victim !== undefined) {
      slots[victim] = makeRest(days[victim]);
    }
  }

  return slots.filter((s): s is PlannedWorkout => s !== null);
}

function liftFocusCycle(prefs: WeekPreferences): LiftFocus[] {
  if (prefs.liftSplit === "push-pull-legs") {
    return ["push", "pull", "legs"];
  }
  return ["upper", "lower", "upper"];
}

function liftSchedule(
  prefs: WeekPreferences,
  count: number,
): Array<{ dayIndex: number; focus: LiftFocus }> {
  const focuses = liftFocusCycle(prefs);
  // Prefer Mon / Wed / Fri — busy-friendly, clear of Saturday long run
  const preferredDays = count === 2 ? [0, 2] : [0, 2, 4];
  return preferredDays.slice(0, count).map((dayIndex, i) => ({
    dayIndex,
    focus: focuses[i],
  }));
}

function findEmptyWeekday(
  slots: Array<PlannedWorkout | null>,
  near: number,
): number | null {
  const order = [near, 0, 2, 4, 3, 1, 6, 5];
  for (const i of order) {
    if (i >= 0 && i < 7 && !slots[i]) return i;
  }
  return null;
}

function volumeScale(baseline: FitnessBaseline): number {
  const mins = baseline.weeklyRunMinutes;
  if (!mins || mins <= 0) return 1;
  return Math.min(1.25, Math.max(0.65, mins / 180));
}

function scaledMiles(miles: number, scale: number): number {
  return Math.round(miles * scale * 10) / 10;
}

function makeLongRun(
  date: Date,
  baseline: FitnessBaseline,
  scale: number,
): PlannedWorkout {
  const miles = scaledMiles(7.5, scale);
  const distanceKm = milesToKm(miles);
  return {
    id: uid("w"),
    date: toISODate(date),
    kind: "run",
    title: "Long run",
    description: `Steady aerobic long run (~${formatDistance(distanceKm)}). Start easy, settle into conversational pace. This is your primary endurance builder toward the half marathon — protect it when you can.`,
    durationMin: Math.round((distanceKm * baseline.zones.easy) / 60) + 5,
    intensity: "key",
    runFocus: "long",
    targetPaceSecPerKm: baseline.zones.easy,
    targetHr: baseline.zones.easyHr,
    distanceKm,
  };
}

function makeQualityRun(
  date: Date,
  baseline: FitnessBaseline,
  runDays: number,
  scale: number,
): PlannedWorkout {
  const miles = scaledMiles(5, scale);
  const distanceKm = milesToKm(miles);
  const useIntervals = runDays >= 4;
  if (useIntervals) {
    return {
      id: uid("w"),
      date: toISODate(date),
      kind: "run",
      title: "Intervals — 5×3 min",
      description: `Warm up 15 min easy. 5×3 min at interval pace with 2 min jog recoveries. Cool down 10 min. Builds 10K speed without wrecking the week (~${formatDistance(distanceKm)} total).`,
      durationMin: Math.max(40, Math.round((distanceKm * baseline.zones.easy) / 60)),
      intensity: "hard",
      runFocus: "intervals",
      targetPaceSecPerKm: baseline.zones.interval,
      targetHr: baseline.zones.thresholdHr,
      distanceKm,
    };
  }
  return {
    id: uid("w"),
    date: toISODate(date),
    kind: "run",
    title: "Tempo run",
    description: `Warm up 12 min. 20–25 min continuous at threshold / comfortably hard. Cool down 10 min. Anchors 10K fitness (~${formatDistance(distanceKm)} total).`,
    durationMin: Math.max(40, Math.round((distanceKm * baseline.zones.easy) / 60)),
    intensity: "hard",
    runFocus: "tempo",
    targetPaceSecPerKm: baseline.zones.threshold,
    targetHr: baseline.zones.thresholdHr,
    distanceKm,
  };
}

function makeEasyRun(
  date: Date,
  baseline: FitnessBaseline,
  recovery: boolean,
  scale: number,
): PlannedWorkout {
  const miles = scaledMiles(recovery ? 3 : 4.5, scale);
  const distanceKm = milesToKm(miles);
  return {
    id: uid("w"),
    date: toISODate(date),
    kind: "run",
    title: recovery ? "Recovery jog" : "Easy run",
    description: recovery
      ? `Very easy (~${formatDistance(distanceKm)}). If legs are heavy from lifting or life, keep it short or swap to easy bike/row.`
      : `Zone 2 aerobic run (~${formatDistance(distanceKm)}). Nose-breathing effort. This is flex-friendly if surf/ski conditions are good.`,
    durationMin: Math.round((distanceKm * baseline.zones.easy) / 60),
    intensity: recovery ? "recovery" : "easy",
    runFocus: recovery ? "recovery" : "easy",
    targetPaceSecPerKm: baseline.zones.easy,
    targetHr: baseline.zones.easyHr,
    distanceKm,
  };
}

function makeLift(date: Date, focus: LiftFocus): PlannedWorkout {
  const meta = liftSessionMeta(focus);
  return {
    id: uid("w"),
    date: toISODate(date),
    kind: "lift",
    title: meta.title,
    description: meta.description,
    durationMin: meta.durationMin,
    intensity: "moderate",
    liftFocus: focus,
    exercises: exercisesForFocus(focus),
  };
}

function makeRest(date: Date): PlannedWorkout {
  return {
    id: uid("w"),
    date: toISODate(date),
    kind: "rest",
    title: "Rest / life",
    description:
      "Full rest or light walking. Busy weekdays count — protecting recovery is part of the plan.",
    durationMin: 0,
    intensity: "recovery",
  };
}

/** Update run targets on the current week without wiping flex swaps or completed days. */
export function retargetWorkouts(
  workouts: PlannedWorkout[],
  baseline: FitnessBaseline,
): PlannedWorkout[] {
  return workouts.map((w) => {
    if (w.completed || w.kind !== "run") return w;
    const pace =
      w.runFocus === "intervals"
        ? baseline.zones.interval
        : w.runFocus === "tempo" || w.runFocus === "race-pace"
          ? baseline.zones.threshold
          : baseline.zones.easy;
    const hr =
      w.runFocus === "intervals" || w.runFocus === "tempo"
        ? baseline.zones.thresholdHr
        : baseline.zones.easyHr;
    const durationMin =
      w.distanceKm && pace
        ? Math.round((w.distanceKm * pace) / 60) + (w.runFocus === "long" ? 5 : 0)
        : w.durationMin;
    return {
      ...w,
      targetPaceSecPerKm: pace,
      targetHr: hr,
      durationMin,
    };
  });
}

export function weekWasCustomized(workouts: PlannedWorkout[]): boolean {
  return workouts.some((w) => Boolean(w.completed || w.swapNote));
}

export function weekSummary(workouts: PlannedWorkout[]) {
  const runs = workouts.filter((w) => w.kind === "run" || w.plannedKind === "run");
  const lifts = workouts.filter((w) => w.kind === "lift");
  const rests = workouts.filter((w) => w.kind === "rest");
  const flexed = workouts.filter((w) => w.swapNote);
  const runMinutes = workouts
    .filter((w) => w.kind === "run")
    .reduce((sum, w) => sum + w.durationMin, 0);
  return {
    runSessions: runs.filter((w) => w.kind === "run").length,
    liftSessions: lifts.length,
    restDays: rests.length,
    flexedSessions: flexed.length,
    runMinutes,
  };
}
