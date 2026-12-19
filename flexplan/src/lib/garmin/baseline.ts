import type { FitnessBaseline } from "@/lib/types";
import { pacesFrom5k, pacesFrom10k } from "@/lib/training/paces";
import type { GarminActivityRow } from "@/lib/garmin/parse-csv";

export function baselineFromActivities(
  activities: GarminActivityRow[],
  source: FitnessBaseline["source"] = "garmin-csv",
): FitnessBaseline {
  const runs = activities
    .filter((a) => isRunType(a.type))
    .filter((a) => a.distanceKm && a.durationSec)
    .sort((a, b) => parseDate(b.date) - parseDate(a.date));

  const easyRuns = runs.filter(
    (a) => (a.distanceKm ?? 0) >= 3 && (a.distanceKm ?? 0) <= 12,
  );
  const hardCandidates = runs.filter(
    (a) =>
      (a.distanceKm ?? 0) >= 4.8 &&
      (a.distanceKm ?? 0) <= 11 &&
      a.avgPaceSecPerKm &&
      a.avgHr &&
      a.avgHr >= 155,
  );

  const easyPace =
    median(easyRuns.map((a) => a.avgPaceSecPerKm!).filter(Boolean)) ??
    median(runs.map((a) => a.avgPaceSecPerKm!).filter(Boolean)) ??
    360;

  const easyHrs = easyRuns.map((a) => a.avgHr).filter((n): n is number => !!n);
  const hardHrs = hardCandidates
    .map((a) => a.avgHr)
    .filter((n): n is number => !!n);

  const fiveK = runs.find(
    (a) => (a.distanceKm ?? 0) >= 4.9 && (a.distanceKm ?? 0) <= 5.3,
  );
  const tenK = runs.find(
    (a) => (a.distanceKm ?? 0) >= 9.8 && (a.distanceKm ?? 0) <= 10.5,
  );

  let zones = tenK?.durationSec
    ? pacesFrom10k(tenK.durationSec)
    : fiveK?.durationSec
      ? pacesFrom5k(fiveK.durationSec)
      : {
          easy: Math.round(easyPace),
          marathon: Math.round(easyPace - 40),
          threshold: Math.round(easyPace - 55),
          interval: Math.round(easyPace - 75),
        };

  if (!tenK && !fiveK) {
    zones = {
      easy: Math.round(easyPace),
      marathon: Math.round(easyPace - 40),
      threshold: Math.round(easyPace - 55),
      interval: Math.round(easyPace - 75),
    };
  }

  const avgEasyHr = easyHrs.length ? Math.round(median(easyHrs)!) : undefined;
  const avgHardHr = hardHrs.length ? Math.round(median(hardHrs)!) : undefined;
  if (avgEasyHr) zones.easyHr = avgEasyHr;
  if (avgHardHr) zones.thresholdHr = avgHardHr;

  const weekMs = 7 * 24 * 3600 * 1000;
  const now = Date.now();
  const recentMinutes = runs
    .filter((a) => now - parseDate(a.date) < weekMs * 3)
    .reduce((sum, a) => sum + (a.durationSec ?? 0) / 60, 0);

  const sourceLabel =
    source === "garmin-api"
      ? "Garmin Personal API"
      : source === "garmin-csv"
        ? "Garmin CSV"
        : "imported activities";

  return {
    source,
    updatedAt: new Date().toISOString(),
    recent5kSeconds: fiveK?.durationSec,
    recent10kSeconds: tenK?.durationSec,
    easyPaceSecPerKm: zones.easy,
    thresholdPaceSecPerKm: zones.threshold,
    avgEasyHr,
    avgHardHr,
    weeklyRunMinutes: Math.round(recentMinutes / 3),
    notes: `Derived from ${runs.length} run activities via ${sourceLabel}.`,
    zones,
  };
}

function isRunType(type: string): boolean {
  return /run/i.test(type) || type === "1";
}

function parseDate(raw: string): number {
  const t = Date.parse(raw);
  return Number.isNaN(t) ? 0 : t;
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}
