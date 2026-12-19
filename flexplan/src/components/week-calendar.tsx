"use client";

import { format } from "date-fns";
import type { PlannedWorkout } from "@/lib/types";
import { SPORT_LABELS } from "@/lib/types";
import {
  addDays,
  cn,
  formatDistance,
  formatDuration,
  formatPace,
  parseISODate,
} from "@/lib/utils";
import { sportAccent } from "@/components/sport-styles";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface WeekCalendarProps {
  weekStart: string;
  workouts: PlannedWorkout[];
  selectedId?: string | null;
  onSelect: (workout: PlannedWorkout) => void;
}

export function WeekCalendar({
  weekStart,
  workouts: weekWorkouts,
  selectedId,
  onSelect,
}: WeekCalendarProps) {
  const start = parseISODate(weekStart);
  const byDate = new Map(weekWorkouts.map((w) => [w.date, w]));

  return (
    <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-7">
      {DAY_NAMES.map((name, i) => {
        const date = addDays(start, i);
        const iso = format(date, "yyyy-MM-dd");
        const workout = byDate.get(iso);
        const isToday = format(new Date(), "yyyy-MM-dd") === iso;
        const accent = workout ? sportAccent[workout.kind] : sportAccent.rest;

        return (
          <button
            key={iso}
            type="button"
            onClick={() => workout && onSelect(workout)}
            className={cn(
              "group relative flex min-h-[160px] flex-col overflow-hidden rounded-2xl border border-white/40 bg-white/70 p-3 text-left shadow-sm backdrop-blur transition",
              "hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/50",
              selectedId && workout?.id === selectedId && "ring-2 ring-teal-700/40",
              isToday && "border-teal-600/40",
            )}
          >
            <div
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 h-1.5",
                accent.bar,
              )}
            />
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-900/55">
                  {name}
                </p>
                <p className="font-[family-name:var(--font-display)] text-2xl text-slate-900">
                  {format(date, "d")}
                </p>
              </div>
              {isToday && (
                <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Today
                </span>
              )}
            </div>

            {workout ? (
              <div className="mt-auto space-y-2">
                <span
                  className={cn(
                    "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    accent.chip,
                  )}
                >
                  {SPORT_LABELS[workout.kind]}
                </span>
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                  {workout.title}
                </p>
                <p className="text-xs text-slate-600">
                  {workout.kind === "rest"
                    ? "Recovery"
                    : formatDuration(workout.durationMin)}
                  {workout.distanceKm
                    ? ` · ${formatDistance(workout.distanceKm)}`
                    : ""}
                  {workout.targetPaceSecPerKm
                    ? ` · ${formatPace(workout.targetPaceSecPerKm)}`
                    : ""}
                  {workout.completed ? " · done" : ""}
                  {workout.swapNote ? " · flexed" : ""}
                </p>
              </div>
            ) : (
              <p className="mt-auto text-sm text-slate-500">Empty</p>
            )}
          </button>
        );
      })}
    </div>
  );
}
