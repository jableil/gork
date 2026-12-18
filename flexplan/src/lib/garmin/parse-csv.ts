import type { FitnessBaseline } from "@/lib/types";
import { pacesFrom5k, pacesFrom10k } from "@/lib/training/paces";

export interface GarminActivityRow {
  type: string;
  date: string;
  title: string;
  distanceKm?: number;
  durationSec?: number;
  avgHr?: number;
  avgPaceSecPerKm?: number;
}

export interface GarminImportResult {
  activities: GarminActivityRow[];
  baseline: FitnessBaseline;
  summary: string;
}

/** Parse Garmin Connect activity CSV exports (and close variants). */
export function parseGarminCsv(text: string): GarminImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new Error("CSV looks empty. Export activities from Garmin Connect and try again.");
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = {
    type: findCol(header, ["activity type", "type", "sport"]),
    date: findCol(header, ["date", "start time", "start"]),
    title: findCol(header, ["title", "activity name", "name"]),
    distance: findCol(header, ["distance", "distance (km)", "distance (mi)"]),
    time: findCol(header, ["time", "duration", "total time"]),
    avgHr: findCol(header, ["avg hr", "average hr", "avg heart rate", "average heart rate"]),
    avgPace: findCol(header, ["avg pace", "average pace", "avg pace (min/km)", "avg pace (min/mi)"]),
  };

  if (idx.type < 0 || idx.date < 0) {
    throw new Error(
      "Couldn't find Activity Type / Date columns. Use Garmin Connect → Activities → Export CSV.",
    );
  }

  const distanceIsMiles = header[idx.distance]?.includes("(mi)") ?? false;
  const paceIsMiles =
    header[idx.avgPace]?.includes("mi") ||
    header.some((h) => h.includes("min/mi"));

  const activities: GarminActivityRow[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !c.trim())) continue;
    const type = row[idx.type]?.trim() ?? "";
    const date = row[idx.date]?.trim() ?? "";
    if (!type || !date) continue;

    const distanceRaw = idx.distance >= 0 ? parseNumber(row[idx.distance]) : undefined;
    let distanceKm = distanceRaw;
    if (distanceRaw !== undefined && distanceIsMiles) {
      distanceKm = distanceRaw * 1.60934;
    }

    const durationSec =
      idx.time >= 0 ? parseDurationToSeconds(row[idx.time]) : undefined;
    const avgHr = idx.avgHr >= 0 ? parseNumber(row[idx.avgHr]) : undefined;

    let avgPaceSecPerKm =
      idx.avgPace >= 0 ? parsePaceToSec(row[idx.avgPace]) : undefined;
    if (avgPaceSecPerKm !== undefined && paceIsMiles) {
      avgPaceSecPerKm = avgPaceSecPerKm / 1.60934;
    }
    if (
      avgPaceSecPerKm === undefined &&
      distanceKm &&
      durationSec &&
      distanceKm > 0
    ) {
      avgPaceSecPerKm = durationSec / distanceKm;
    }

    activities.push({
      type,
      date,
      title: (idx.title >= 0 ? row[idx.title] : type)?.trim() ?? type,
      distanceKm,
      durationSec,
      avgHr,
      avgPaceSecPerKm,
    });
  }

  if (activities.length === 0) {
    throw new Error("No activities found in that CSV.");
  }

  const baseline = baselineFromActivities(activities);
  const runs = activities.filter((a) => /run/i.test(a.type));
  const summary = `Imported ${activities.length} activities (${runs.length} runs). Baseline updated from recent running efforts.`;

  return { activities, baseline, summary };
}

function baselineFromActivities(activities: GarminActivityRow[]): FitnessBaseline {
  const runs = activities
    .filter((a) => /run/i.test(a.type))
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

  // Detect race-like 5k / 10k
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

  // Blend imported easy pace if we didn't get a race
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

  return {
    source: "garmin-csv",
    updatedAt: new Date().toISOString(),
    recent5kSeconds: fiveK?.durationSec,
    recent10kSeconds: tenK?.durationSec,
    easyPaceSecPerKm: zones.easy,
    thresholdPaceSecPerKm: zones.threshold,
    avgEasyHr,
    avgHardHr,
    weeklyRunMinutes: Math.round(recentMinutes / 3),
    notes: `Derived from ${runs.length} run activities in your Garmin export.`,
    zones,
  };
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (c === "\r") {
      // skip
    } else {
      cell += c;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function findCol(header: string[], candidates: string[]): number {
  for (const c of candidates) {
    const i = header.findIndex((h) => h === c || h.includes(c));
    if (i >= 0) return i;
  }
  return -1;
}

function parseNumber(raw?: string): number | undefined {
  if (!raw) return undefined;
  const n = Number(String(raw).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

function parseDurationToSeconds(raw?: string): number | undefined {
  if (!raw) return undefined;
  const parts = raw.trim().split(":").map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return undefined;
}

function parsePaceToSec(raw?: string): number | undefined {
  if (!raw) return undefined;
  // Formats: 5:30, 5:30 /km, 8:45 /mi
  const match = raw.trim().match(/(\d+):(\d{2})/);
  if (!match) return undefined;
  return Number(match[1]) * 60 + Number(match[2]);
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

/** Tiny sample CSV for demos / tests */
export const SAMPLE_GARMIN_CSV = `Activity Type,Date,Title,Distance,Time,Avg HR,Avg Pace
Running,2026-03-10 06:30:00,Easy Morning,7.20,0:42:10,141,5:51
Running,2026-03-08 07:00:00,Tempo,8.10,0:44:05,167,5:26
Running,2026-03-05 06:15:00,Intervals,9.00,0:48:20,171,5:22
Running,2026-03-01 08:00:00,Long Run,14.00,1:25:40,148,6:07
Running,2026-02-22 09:00:00,10K Race,10.00,0:54:30,174,5:27
Cycling,2026-03-09 17:00:00,Commute,18.50,0:52:00,128,
Surfing,2026-03-07 15:30:00,Evening Surf,,1:20:00,118,
`;
