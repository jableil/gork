"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useAppState } from "@/hooks/use-app-state";
import { WeekCalendar } from "@/components/week-calendar";
import { WorkoutPanel } from "@/components/workout-panel";
import { GarminImport } from "@/components/garmin-import";
import { PlanSettings } from "@/components/plan-settings";
import { SyncExport } from "@/components/sync-export";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDuration, parseISODate } from "@/lib/utils";
import type { PlannedWorkout } from "@/lib/types";

export function PlannerApp() {
  const {
    state,
    hydrated,
    summary,
    shiftWeek,
    regenerate,
    setPreferences,
    setBaseline,
    swapWorkout,
    completeWorkout,
    setRest,
    resetAll,
  } = useAppState();

  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected: PlannedWorkout | null = useMemo(() => {
    if (!state) return null;
    return state.workouts.find((w) => w.id === selectedId) ?? null;
  }, [state, selectedId]);

  if (!hydrated || !state || !summary) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-600">
        Loading your week…
      </div>
    );
  }

  const weekLabel = format(parseISODate(state.weekStart), "MMM d");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="relative overflow-hidden rounded-[2rem] border border-white/40 bg-slate-950 text-white shadow-xl">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(45,212,191,0.35),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,0.25),_transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:28px_28px]" />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.4fr_0.8fr] lg:p-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-200/80">
              FlexPlan
            </p>
            <h1 className="mt-3 max-w-xl font-[family-name:var(--font-display)] text-4xl leading-[1.05] tracking-tight sm:text-5xl">
              Run the plan.
              <span className="block text-teal-200">Flex the rest.</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-200/90 sm:text-base">
              A week calendar for 10k → half-marathon training that still makes
              room for surf, ski, bike, row, and a steady lifting split—without
              pretending every cardio day has to be a run.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 self-end sm:grid-cols-4 lg:grid-cols-2">
            <HeroStat label="Runs" value={`${summary.runSessions}`} />
            <HeroStat label="Lifts" value={`${summary.liftSessions}`} />
            <HeroStat label="Rest" value={`${summary.restDays}`} />
            <HeroStat
              label="Run load"
              value={formatDuration(summary.runMinutes)}
            />
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800/70">
            This week
          </p>
          <h2 className="font-[family-name:var(--font-display)] text-3xl text-slate-950">
            Week of {weekLabel}
          </h2>
          {summary.flexedSessions > 0 && (
            <p className="mt-1 text-sm text-sky-800">
              {summary.flexedSessions} session
              {summary.flexedSessions === 1 ? "" : "s"} flexed off-plan
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => shiftWeek(-1)}>
            Previous
          </Button>
          <Button variant="outline" onClick={() => shiftWeek(1)}>
            Next
          </Button>
          <Button onClick={regenerate}>Rebuild week</Button>
        </div>
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[1.55fr_0.9fr]">
        <WeekCalendar
          weekStart={state.weekStart}
          workouts={state.workouts}
          selectedId={selectedId}
          onSelect={(w) => setSelectedId(w.id)}
        />
        <WorkoutPanel
          workout={selected}
          preferences={state.preferences}
          onSwap={(sport) => selected && swapWorkout(selected.id, sport)}
          onComplete={() => selected && completeWorkout(selected.id)}
          onRest={() => selected && setRest(selected.id)}
          onClose={() => setSelectedId(null)}
        />
      </section>

      <section className="rounded-[2rem] border border-white/50 bg-white/70 p-4 shadow-sm backdrop-blur sm:p-6">
        <Tabs defaultValue="baseline">
          <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1">
            <TabsTrigger value="baseline">Baseline</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="sync">Garmin sync</TabsTrigger>
          </TabsList>
          <TabsContent value="baseline">
            <GarminImport
              baseline={state.baseline}
              onBaseline={(b) => setBaseline(b, false)}
            />
          </TabsContent>
          <TabsContent value="settings">
            <PlanSettings
              preferences={state.preferences}
              onChange={setPreferences}
              onRegenerate={regenerate}
              onReset={resetAll}
            />
          </TabsContent>
          <TabsContent value="sync">
            <SyncExport
              weekStart={state.weekStart}
              workouts={state.workouts}
            />
          </TabsContent>
        </Tabs>
      </section>

      <footer className="pb-8 text-center text-xs text-slate-500">
        Plans save in this browser. Import Garmin CSVs locally — nothing is
        uploaded to a server.
      </footer>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-100/70">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-2xl text-white">
        {value}
      </p>
    </div>
  );
}
