"use client";

import type { CardioSport, PlannedWorkout, WeekPreferences } from "@/lib/types";
import { CARDIO_SWAPS, SPORT_LABELS } from "@/lib/types";
import { canSwapWorkout, suggestSwaps } from "@/lib/training/swaps";
import { cn, formatDistance, formatDuration, formatPace } from "@/lib/utils";
import { sportAccent } from "@/components/sport-styles";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface WorkoutPanelProps {
  workout: PlannedWorkout | null;
  preferences: WeekPreferences;
  onSwap: (sport: CardioSport) => void;
  onComplete: () => void;
  onRest: () => void;
  onClose: () => void;
}

export function WorkoutPanel({
  workout,
  preferences,
  onSwap,
  onComplete,
  onRest,
  onClose,
}: WorkoutPanelProps) {
  if (!workout) {
    return (
      <aside className="rounded-3xl border border-white/50 bg-white/65 p-6 shadow-sm backdrop-blur">
        <p className="font-[family-name:var(--font-display)] text-xl text-slate-900">
          Pick a day
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Open any session to see paces, lifting details, or flex it into surf,
          ski, bike, or row when conditions win.
        </p>
      </aside>
    );
  }

  const accent = sportAccent[workout.kind];
  const swapGate = canSwapWorkout(workout, preferences.protectLongRun);
  const swaps = suggestSwaps(workout).filter((s) =>
    CARDIO_SWAPS.includes(s.sport),
  );
  const isCardio = workout.kind !== "lift" && workout.kind !== "rest";

  return (
    <aside className="relative overflow-hidden rounded-3xl border border-white/50 bg-white/75 shadow-sm backdrop-blur">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-24 bg-gradient-to-b opacity-90",
          accent.soft,
        )}
      />
      <div className="relative space-y-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Badge
              variant="outline"
              className={cn("border font-medium", accent.chip)}
            >
              {SPORT_LABELS[workout.kind]}
              {workout.intensity !== "recovery" ? ` · ${workout.intensity}` : ""}
            </Badge>
            <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl leading-tight text-slate-950">
              {workout.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {formatDuration(workout.durationMin)}
              {workout.distanceKm ? ` · ~${formatDistance(workout.distanceKm)}` : ""}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <p className="text-sm leading-relaxed text-slate-700">
          {workout.description}
        </p>

        {workout.swapNote && (
          <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-950">
            {workout.swapNote}
          </p>
        )}

        {(workout.targetPaceSecPerKm || workout.targetHr) && (
          <div className="grid grid-cols-2 gap-3">
            {workout.targetPaceSecPerKm ? (
              <Metric
                label="Target pace"
                value={formatPace(workout.targetPaceSecPerKm)}
              />
            ) : null}
            {workout.targetHr ? (
              <Metric
                label={
                  workout.runFocus === "intervals" || workout.runFocus === "tempo"
                    ? "Target HR"
                    : "Easy HR cap"
                }
                value={
                  workout.runFocus === "intervals" || workout.runFocus === "tempo"
                    ? `~${workout.targetHr} bpm`
                    : `≤ ${workout.targetHr} bpm`
                }
              />
            ) : null}
          </div>
        )}

        {workout.exercises && workout.exercises.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Session
            </h3>
            <ul className="mt-3 space-y-2">
              {workout.exercises.map((ex) => (
                <li
                  key={ex.name}
                  className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{ex.name}</p>
                    {ex.notes ? (
                      <p className="text-xs text-slate-500">{ex.notes}</p>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-xs tabular-nums text-slate-600">
                    {ex.sets}×{ex.reps}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isCardio && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Flex this session
            </h3>
            {!swapGate.ok ? (
              <p className="mt-2 text-sm text-amber-800">{swapGate.reason}</p>
            ) : (
              <>
                {swapGate.reason ? (
                  <p className="mt-2 text-xs text-slate-500">{swapGate.reason}</p>
                ) : null}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {swaps.map((s) => (
                    <button
                      key={s.sport}
                      type="button"
                      onClick={() => onSwap(s.sport)}
                      className="rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-left transition hover:border-teal-600/40 hover:bg-teal-50/50"
                    >
                      <p className="text-sm font-semibold text-slate-900">
                        {SPORT_LABELS[s.sport]}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        ~{s.durationMin} min
                      </p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {!workout.completed && workout.kind !== "rest" && (
            <Button onClick={onComplete}>Mark done</Button>
          )}
          {workout.kind !== "rest" && (
            <Button variant="outline" onClick={onRest}>
              Convert to rest
            </Button>
          )}
          {workout.completed && (
            <Badge className="bg-teal-700 text-white">Completed</Badge>
          )}
        </div>
      </div>
    </aside>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-900/[0.04] px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-xl text-slate-900">
        {value}
      </p>
    </div>
  );
}
