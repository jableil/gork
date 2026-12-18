import type { LiftExercise, LiftFocus } from "@/lib/types";

const UPPER: LiftExercise[] = [
  { name: "Barbell or dumbbell bench press", sets: 3, reps: "6–8" },
  { name: "Bent-over row / chest-supported row", sets: 3, reps: "8–10" },
  { name: "Overhead press", sets: 3, reps: "6–8" },
  { name: "Pull-ups or lat pulldown", sets: 3, reps: "6–10" },
  { name: "Lateral raises", sets: 2, reps: "12–15" },
  { name: "Face pulls", sets: 2, reps: "12–15" },
  { name: "Optional: curls + triceps", sets: 2, reps: "10–12", notes: "Skip if short on time" },
];

const LOWER: LiftExercise[] = [
  { name: "Back squat or goblet squat", sets: 3, reps: "5–8" },
  { name: "Romanian deadlift", sets: 3, reps: "6–8" },
  { name: "Bulgarian split squat or lunges", sets: 3, reps: "8–10/leg" },
  { name: "Hip thrust or glute bridge", sets: 3, reps: "8–12" },
  { name: "Calf raises", sets: 3, reps: "10–15" },
  { name: "Core: dead bug or plank", sets: 3, reps: "8–12 / 40s", notes: "Keep easy before long-run weekend" },
];

const PUSH: LiftExercise[] = [
  { name: "Bench press", sets: 4, reps: "5–8" },
  { name: "Overhead press", sets: 3, reps: "6–8" },
  { name: "Incline dumbbell press", sets: 3, reps: "8–10" },
  { name: "Dips or triceps pushdown", sets: 3, reps: "8–12" },
  { name: "Lateral raises", sets: 3, reps: "12–15" },
];

const PULL: LiftExercise[] = [
  { name: "Deadlift or trap-bar deadlift", sets: 3, reps: "3–5", notes: "Keep moderate; leave gas for runs" },
  { name: "Pull-ups / lat pulldown", sets: 3, reps: "6–10" },
  { name: "Barbell or dumbbell row", sets: 3, reps: "6–10" },
  { name: "Seated cable row or face pulls", sets: 3, reps: "10–12" },
  { name: "Hammer curls", sets: 2, reps: "10–12" },
];

const LEGS: LiftExercise[] = [
  { name: "Squat variation", sets: 4, reps: "5–8" },
  { name: "Romanian deadlift", sets: 3, reps: "6–8" },
  { name: "Walking lunges", sets: 3, reps: "10/leg" },
  { name: "Leg press or step-ups", sets: 3, reps: "10–12" },
  { name: "Calf raises + core", sets: 3, reps: "12–15" },
];

export function exercisesForFocus(focus: LiftFocus): LiftExercise[] {
  switch (focus) {
    case "upper":
      return UPPER;
    case "lower":
      return LOWER;
    case "push":
      return PUSH;
    case "pull":
      return PULL;
    case "legs":
      return LEGS;
    case "full":
      return [...UPPER.slice(0, 3), ...LOWER.slice(0, 3)];
  }
}

export function liftSessionMeta(focus: LiftFocus): {
  title: string;
  description: string;
  durationMin: number;
} {
  const labels: Record<LiftFocus, string> = {
    upper: "Upper body",
    lower: "Lower body",
    push: "Push",
    pull: "Pull",
    legs: "Legs",
    full: "Full body",
  };
  return {
    title: `${labels[focus]} lift`,
    description:
      "60–75 min strength session. Warm up 8–10 min, leave 1–2 reps in reserve on compounds, finish with mobility.",
    durationMin: 70,
  };
}
