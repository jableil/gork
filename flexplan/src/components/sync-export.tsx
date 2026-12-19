"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import type { PlannedWorkout } from "@/lib/types";
import { SPORT_LABELS } from "@/lib/types";
import {
  formatDistance,
  formatDuration,
  formatPace,
  parseISODate,
} from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SyncExportProps {
  weekStart: string;
  workouts: PlannedWorkout[];
}

export function SyncExport({ weekStart, workouts }: SyncExportProps) {
  const [copied, setCopied] = useState(false);

  const checklist = useMemo(
    () => buildChecklist(weekStart, workouts),
    [weekStart, workouts],
  );

  async function copyText() {
    await navigator.clipboard.writeText(checklist);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadJson() {
    const blob = new Blob(
      [JSON.stringify({ weekStart, workouts }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flexplan-${weekStart}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadIcs() {
    const ics = buildIcs(workouts);
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flexplan-${weekStart}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-[family-name:var(--font-display)] text-2xl text-slate-950">
          Manual Garmin sync
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Once a week—or whenever you flex the plan—copy this checklist into
          Garmin Connect workouts, or drop the calendar file on your phone.
        </p>
      </div>

      <ol className="list-decimal space-y-1 rounded-2xl bg-slate-900/[0.04] px-5 py-4 text-sm text-slate-700">
        <li>Open Garmin Connect → Training → Workouts</li>
        <li>Create each session below (or update ones that changed)</li>
        <li>Schedule them on the matching dates so they push to your Forerunner 970</li>
        <li>After you train, mark the day done here so the week stays honest</li>
      </ol>

      <pre className="max-h-72 overflow-auto rounded-2xl border border-slate-200 bg-white/80 p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-800">
        {checklist}
      </pre>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={copyText}>
          {copied ? "Copied" : "Copy checklist"}
        </Button>
        <Button type="button" variant="outline" onClick={downloadIcs}>
          Download .ics calendar
        </Button>
        <Button type="button" variant="outline" onClick={downloadJson}>
          Download JSON backup
        </Button>
      </div>
    </div>
  );
}

function buildChecklist(weekStart: string, workouts: PlannedWorkout[]): string {
  const startLabel = format(parseISODate(weekStart), "MMM d, yyyy");
  const lines = [
    `FlexPlan week of ${startLabel}`,
    "Manual sync → Garmin Connect → Training → Workouts",
    "",
  ];

  const ordered = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  for (const w of ordered) {
    const day = format(parseISODate(w.date), "EEE MMM d");
    lines.push(`${day} — ${SPORT_LABELS[w.kind]}: ${w.title}`);
    if (w.kind === "rest") {
      lines.push("  Rest / busy-day recovery");
    } else {
      lines.push(`  Duration: ${formatDuration(w.durationMin)}`);
      if (w.distanceKm) lines.push(`  Distance: ~${formatDistance(w.distanceKm)}`);
      if (w.targetPaceSecPerKm) {
        lines.push(`  Target pace: ${formatPace(w.targetPaceSecPerKm)}`);
      }
      if (w.targetHr) {
        lines.push(
          w.runFocus === "intervals" || w.runFocus === "tempo"
            ? `  Target HR: ~${w.targetHr} bpm`
            : `  Easy HR cap: ≤ ${w.targetHr} bpm`,
        );
      }
      if (w.swapNote) lines.push(`  Note: ${w.swapNote}`);
      if (w.exercises?.length) {
        lines.push("  Lifts:");
        for (const ex of w.exercises) {
          lines.push(`    - ${ex.name}: ${ex.sets}×${ex.reps}`);
        }
      }
      lines.push(`  Detail: ${w.description}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function buildIcs(workouts: PlannedWorkout[]): string {
  const stamp = format(new Date(), "yyyyMMdd'T'HHmmss'Z'");
  const events = workouts
    .filter((w) => w.kind !== "rest")
    .map((w) => {
      const day = w.date.replaceAll("-", "");
      const desc = escapeIcs(
        [
          w.description,
          w.targetPaceSecPerKm
            ? `Pace ${formatPace(w.targetPaceSecPerKm)}`
            : null,
          w.swapNote,
        ]
          .filter(Boolean)
          .join("\\n"),
      );
      return [
        "BEGIN:VEVENT",
        `UID:${w.id}@flexplan`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`,
        `DTEND;VALUE=DATE:${day}`,
        `SUMMARY:${escapeIcs(`${SPORT_LABELS[w.kind]}: ${w.title}`)}`,
        `DESCRIPTION:${desc}`,
        "END:VEVENT",
      ].join("\r\n");
    });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FlexPlan//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}

function escapeIcs(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}
