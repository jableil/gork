import type { AppState, WeekPreferences } from "@/lib/types";
import { DEFAULT_PREFERENCES } from "@/lib/types";
import { sampleBaseline } from "@/lib/training/paces";
import { generateWeek } from "@/lib/training/generator";
import { startOfWeek, toISODate } from "@/lib/utils";

const KEY = "flexplan:v1";

export function createInitialState(now = new Date()): AppState {
  const weekStart = startOfWeek(now);
  const baseline = sampleBaseline();
  const preferences: WeekPreferences = { ...DEFAULT_PREFERENCES };
  return {
    version: 1,
    preferences,
    baseline,
    weekStart: toISODate(weekStart),
    workouts: generateWeek(weekStart, preferences, baseline),
  };
}

export function loadState(): AppState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (parsed?.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function clearState(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
}
