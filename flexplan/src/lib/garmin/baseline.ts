import type { FitnessBaseline, PaceZones } from "@/lib/types";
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

  const paced = runs
    .map((a) => a.avgPaceSecPerKm)
    .filter((n): n is number => !!n)
    .sort((a, b) => a - b);
  const slowerHalf = paced.slice(Math.floor(paced.length / 2));
  const easyPace =
    median(slowerHalf) ??
    median(easyRuns.map((a) => a.avgPaceSecPerKm!).filter(Boolean)) ??
    360;

  const { avgEasyHr, avgHardHr, oneGear } = heartRatesFromRuns(
    runs,
    easyRuns,
    hardCandidates,
    easyPace,
  );

  const typicalPace =
    median(runs.map((a) => a.avgPaceSecPerKm!).filter(Boolean)) ?? easyPace;
  const fiveK = fastestRaceLike(runs, 4.9, 5.3, typicalPace);
  const tenK = fastestRaceLike(runs, 9.8, 10.5, typicalPace);

  // Prefer the pace you actually run easy. Only fall back to race math
  // when a recent 5K/10K looks like a real hard effort.
  let zones: PaceZones = {
    easy: Math.round(easyPace),
    marathon: Math.round(easyPace - 40),
    threshold: Math.round(easyPace - 55),
    interval: Math.round(easyPace - 75),
  };
  if (tenK?.durationSec) {
    zones = blendEasyFromRace(pacesFrom10k(tenK.durationSec), easyPace);
  } else if (fiveK?.durationSec) {
    zones = blendEasyFromRace(pacesFrom5k(fiveK.durationSec), easyPace);
  }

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
    notes: oneGear
      ? `Easy pace is the median of your slower recent runs. Recent heart rates clustered together, so easy days use a lower cap than that average. Source: ${sourceLabel}.`
      : `Easy pace is the median of your slower recent runs, not a race-pace formula. Source: ${sourceLabel}.`,
    zones,
  };
}

function fastestRaceLike(
  runs: GarminActivityRow[],
  minKm: number,
  maxKm: number,
  typicalPace: number,
): GarminActivityRow | undefined {
  const candidates = runs.filter((a) => {
    const km = a.distanceKm ?? 0;
    if (km < minKm || km > maxKm || !a.avgPaceSecPerKm) return false;
    const fasterThanTypical = a.avgPaceSecPerKm <= typicalPace - 20;
    const hardHr = (a.avgHr ?? 0) >= 165;
    return fasterThanTypical || hardHr;
  });
  return candidates.sort(
    (a, b) => (a.durationSec ?? Infinity) - (b.durationSec ?? Infinity),
  )[0];
}

function blendEasyFromRace(
  raceZones: PaceZones,
  observedEasyPace: number,
): PaceZones {
  // Keep easy close to how the athlete actually runs easy days.
  const easy = Math.round(observedEasyPace || raceZones.easy);
  return {
    ...raceZones,
    easy,
    marathon: Math.min(raceZones.marathon, easy - 20),
  };
}

function heartRatesFromRuns(
  runs: GarminActivityRow[],
  easyRuns: GarminActivityRow[],
  hardCandidates: GarminActivityRow[],
  easyPace: number,
): { avgEasyHr?: number; avgHardHr?: number; oneGear: boolean } {
  const withHr = runs.filter((a) => a.avgHr && a.avgPaceSecPerKm);
  const slower = withHr.filter(
    (a) => (a.avgPaceSecPerKm ?? 0) >= easyPace - 8,
  );
  const faster = withHr.filter(
    (a) => (a.avgPaceSecPerKm ?? 0) <= easyPace - 20,
  );

  let avgEasyHr = slower.length
    ? Math.round(median(slower.map((a) => a.avgHr!))!)
    : easyRuns.filter((a) => a.avgHr).length
      ? Math.round(median(easyRuns.map((a) => a.avgHr!).filter(Boolean))!)
      : undefined;
  let avgHardHr = faster.length
    ? Math.round(median(faster.map((a) => a.avgHr!))!)
    : hardCandidates.length
      ? Math.round(median(hardCandidates.map((a) => a.avgHr!))!)
      : undefined;

  const allHrs = withHr.map((a) => a.avgHr!);
  const spread =
    allHrs.length >= 2 ? Math.max(...allHrs) - Math.min(...allHrs) : 0;
  let oneGear = false;

  if (avgEasyHr && avgHardHr && avgHardHr - avgEasyHr < 8) {
    oneGear = true;
    avgEasyHr = Math.max(110, avgHardHr - 18);
  } else if (!avgHardHr && avgEasyHr && spread < 8) {
    oneGear = true;
    avgHardHr = avgEasyHr;
    avgEasyHr = Math.max(110, avgEasyHr - 18);
  } else if (!avgEasyHr && avgHardHr) {
    avgEasyHr = Math.max(110, avgHardHr - 18);
  }

  return { avgEasyHr, avgHardHr, oneGear };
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
