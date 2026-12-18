"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AppState,
  CardioSport,
  FitnessBaseline,
  PlannedWorkout,
  WeekPreferences,
} from "@/lib/types";
import {
  clearState,
  createInitialState,
  loadState,
  saveState,
} from "@/lib/storage";
import { generateWeek, weekSummary } from "@/lib/training/generator";
import { applySwap, markCompleted } from "@/lib/training/swaps";
import { addDays, parseISODate, startOfWeek, toISODate } from "@/lib/utils";

export function useAppState() {
  const [state, setState] = useState<AppState | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const existing = loadState();
    setState(existing ?? createInitialState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated && state) saveState(state);
  }, [state, hydrated]);

  const update = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => (prev ? updater(prev) : prev));
  }, []);

  const summary = useMemo(
    () => (state ? weekSummary(state.workouts) : null),
    [state],
  );

  const setWeekStart = useCallback(
    (monday: Date) => {
      update((prev) => {
        const weekStart = startOfWeek(monday);
        return {
          ...prev,
          weekStart: toISODate(weekStart),
          workouts: generateWeek(weekStart, prev.preferences, prev.baseline),
        };
      });
    },
    [update],
  );

  const shiftWeek = useCallback(
    (delta: number) => {
      if (!state) return;
      const next = addDays(parseISODate(state.weekStart), delta * 7);
      setWeekStart(next);
    },
    [state, setWeekStart],
  );

  const regenerate = useCallback(() => {
    update((prev) => ({
      ...prev,
      workouts: generateWeek(
        parseISODate(prev.weekStart),
        prev.preferences,
        prev.baseline,
      ),
    }));
  }, [update]);

  const setPreferences = useCallback(
    (preferences: WeekPreferences) => {
      update((prev) => ({
        ...prev,
        preferences,
        workouts: generateWeek(
          parseISODate(prev.weekStart),
          preferences,
          prev.baseline,
        ),
      }));
    },
    [update],
  );

  const setBaseline = useCallback(
    (baseline: FitnessBaseline, regenerateWeek = true) => {
      update((prev) => ({
        ...prev,
        baseline,
        workouts: regenerateWeek
          ? generateWeek(parseISODate(prev.weekStart), prev.preferences, baseline)
          : prev.workouts.map((w) =>
              w.kind === "run" && w.targetPaceSecPerKm
                ? {
                    ...w,
                    targetPaceSecPerKm:
                      w.runFocus === "intervals"
                        ? baseline.zones.interval
                        : w.runFocus === "tempo"
                          ? baseline.zones.threshold
                          : baseline.zones.easy,
                    targetHr:
                      w.runFocus === "intervals" || w.runFocus === "tempo"
                        ? baseline.zones.thresholdHr
                        : baseline.zones.easyHr,
                  }
                : w,
            ),
      }));
    },
    [update],
  );

  const updateWorkout = useCallback(
    (id: string, patch: Partial<PlannedWorkout>) => {
      update((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) =>
          w.id === id ? { ...w, ...patch } : w,
        ),
      }));
    },
    [update],
  );

  const swapWorkout = useCallback(
    (id: string, sport: CardioSport) => {
      update((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) => {
          if (w.id !== id) return w;
          return applySwap(w, sport, prev.preferences.protectLongRun);
        }),
      }));
    },
    [update],
  );

  const completeWorkout = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) =>
          w.id === id ? markCompleted(w) : w,
        ),
      }));
    },
    [update],
  );

  const setRest = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) =>
          w.id === id
            ? {
                ...w,
                kind: "rest",
                title: "Rest / life",
                description:
                  "Converted to rest. Busy weekday recovery still counts.",
                durationMin: 0,
                intensity: "recovery",
                exercises: undefined,
                runFocus: undefined,
                liftFocus: undefined,
                swapNote: w.kind !== "rest" ? `Was ${w.title}` : w.swapNote,
              }
            : w,
        ),
      }));
    },
    [update],
  );

  const resetAll = useCallback(() => {
    clearState();
    setState(createInitialState());
  }, []);

  return {
    state,
    hydrated,
    summary,
    shiftWeek,
    setWeekStart,
    regenerate,
    setPreferences,
    setBaseline,
    updateWorkout,
    swapWorkout,
    completeWorkout,
    setRest,
    resetAll,
  };
}
