import type { FitnessBaseline, PaceZones } from "@/lib/types";
import { secPerMileToSecPerKm } from "@/lib/utils";

/** Daniels-ish VDOT approximations from race times → training paces (sec/km). */
export function pacesFrom10k(seconds: number): PaceZones {
  // Rough scaling for recreational athletes aiming half marathon.
  const easy = seconds / 10 + 75; // ~easy offset
  const marathon = seconds / 10 + 25;
  const threshold = seconds / 10 - 5;
  const interval = seconds / 10 - 25;
  return {
    easy: Math.round(easy),
    marathon: Math.round(marathon),
    threshold: Math.round(Math.max(threshold, 200)),
    interval: Math.round(Math.max(interval, 180)),
  };
}

export function pacesFrom5k(seconds: number): PaceZones {
  // Convert 5k → approx 10k equivalent (+ ~7%)
  return pacesFrom10k(Math.round(seconds * 2.1));
}

export function buildBaselineFromManual(input: {
  recent5kSeconds?: number;
  recent10kSeconds?: number;
  easyPaceSecPerKm?: number;
  avgEasyHr?: number;
  avgHardHr?: number;
}): FitnessBaseline {
  let zones: PaceZones;
  if (input.recent10kSeconds) {
    zones = pacesFrom10k(input.recent10kSeconds);
  } else if (input.recent5kSeconds) {
    zones = pacesFrom5k(input.recent5kSeconds);
  } else if (input.easyPaceSecPerKm) {
    const easy = input.easyPaceSecPerKm;
    zones = {
      easy,
      marathon: easy - 40,
      threshold: easy - 55,
      interval: easy - 75,
    };
  } else {
    zones = sampleZones();
  }

  if (input.avgEasyHr) zones.easyHr = input.avgEasyHr;
  if (input.avgHardHr) zones.thresholdHr = input.avgHardHr;

  return {
    source: "manual",
    updatedAt: new Date().toISOString(),
    recent5kSeconds: input.recent5kSeconds,
    recent10kSeconds: input.recent10kSeconds,
    easyPaceSecPerKm: zones.easy,
    thresholdPaceSecPerKm: zones.threshold,
    avgEasyHr: input.avgEasyHr,
    avgHardHr: input.avgHardHr,
    zones,
  };
}

export function sampleBaseline(): FitnessBaseline {
  const zones = sampleZones();
  return {
    source: "sample",
    updatedAt: new Date().toISOString(),
    recent5kSeconds: 28 * 60,
    recent10kSeconds: 58 * 60,
    easyPaceSecPerKm: zones.easy,
    thresholdPaceSecPerKm: zones.threshold,
    avgEasyHr: 142,
    avgHardHr: 168,
    weeklyRunMinutes: 180,
    notes: "Sample baseline until you import Garmin CSV or enter race times.",
    zones: { ...zones, easyHr: 142, thresholdHr: 168 },
  };
}

function sampleZones(): PaceZones {
  // ~58 min 10k recreational runner aiming half
  return pacesFrom10k(58 * 60);
}

export function formatRaceTime(totalSeconds?: number): string {
  if (!totalSeconds || totalSeconds <= 0) return "—";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.round(totalSeconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function parseRaceTime(input: string): number | undefined {
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  const parts = trimmed.split(":").map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

/**
 * Parse a pace string into seconds per km.
 * Default assumption is min/mi (e.g. 9:30 or 9:30/mi).
 * Pass `/km` explicitly if the value is metric.
 */
export function parsePacePerKm(input: string): number | undefined {
  const trimmed = input.trim();
  const isKm = /\/km$/i.test(trimmed);
  const cleaned = trimmed.replace(/\/(km|mi|mile|miles)$/i, "");
  const parts = cleaned.split(":").map((p) => Number(p));
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) return undefined;
  const seconds = parts[0] * 60 + parts[1];
  return isKm ? seconds : secPerMileToSecPerKm(seconds);
}
