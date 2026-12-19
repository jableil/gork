import { baselineFromActivities } from "@/lib/garmin/baseline";
import type { GarminActivityRow, GarminImportResult } from "@/lib/garmin/parse-csv";
import { parseGarminCsv, SAMPLE_GARMIN_CSV } from "@/lib/garmin/parse-csv";

const BASE_URL = "https://personal.connectapi.garmin.com";
const TOKEN_PATH =
  "/personalapitoken-service/personal-api/personal-api-key/token";
const ACTIVITIES_PATH = "/activitylist-service/activities/search/activities";

export function isGarminKeyConfigured(): boolean {
  return Boolean(process.env.GARMIN_PERSONAL_API_KEY?.trim());
}

export async function syncFromPersonalApi(options?: {
  days?: number;
  limit?: number;
}): Promise<GarminImportResult & { usingSample: boolean }> {
  const key = process.env.GARMIN_PERSONAL_API_KEY?.trim();
  if (!key) {
    const sample = parseGarminCsv(SAMPLE_GARMIN_CSV);
    return {
      ...sample,
      baseline: {
        ...sample.baseline,
        source: "sample",
        notes:
          "Sample data — set GARMIN_PERSONAL_API_KEY in flexplan/.env.local (or App Secrets for the published app) to pull your real Garmin activities.",
      },
      summary:
        "GARMIN_PERSONAL_API_KEY is not set yet. Loaded sample activities so you can keep exploring.",
      usingSample: true,
    };
  }

  const token = await obtainAccessToken(key);
  const days = options?.days ?? 60;
  const limit = Math.min(options?.limit ?? 100, 100);
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - days);

  const raw = await fetchActivities(token, {
    start: 0,
    limit,
    startDate: toYmd(start),
    endDate: toYmd(end),
  });

  const activities = raw.map(normalizeActivity).filter(Boolean) as GarminActivityRow[];
  if (activities.length === 0) {
    throw new Error(
      "Garmin returned no activities for the last couple of months. Sync a run to Connect and try again.",
    );
  }

  const baseline = baselineFromActivities(activities, "garmin-api");
  const runs = activities.filter((a) => /run/i.test(a.type));
  return {
    activities,
    baseline,
    summary: `Pulled ${activities.length} activities (${runs.length} runs) from Garmin Personal API.`,
    usingSample: false,
  };
}

async function obtainAccessToken(apiKey: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${TOKEN_PATH}`, {
    method: "POST",
    headers: {
      Authorization: `ApiKey ${apiKey}`,
      Accept: "text/plain, application/json",
    },
    cache: "no-store",
  });

  const text = (await res.text()).trim();
  if (!res.ok) {
    throw new Error(
      `Garmin token exchange failed (${res.status}). Check that your Personal API key is still valid.`,
    );
  }

  // Response is usually a raw JWT string; some clients return JSON.
  try {
    const parsed = JSON.parse(text) as { access_token?: string; token?: string };
    const token = parsed.access_token ?? parsed.token;
    if (token) return token;
  } catch {
    // plain JWT
  }
  if (!text || text.length < 20) {
    throw new Error("Garmin token exchange returned an empty token.");
  }
  return text.replace(/^"|"$/g, "");
}

async function fetchActivities(
  token: string,
  params: {
    start: number;
    limit: number;
    startDate: string;
    endDate: string;
  },
): Promise<Record<string, unknown>[]> {
  const qs = new URLSearchParams({
    start: String(params.start),
    limit: String(params.limit),
    startDate: params.startDate,
    endDate: params.endDate,
  });

  const res = await fetch(`${BASE_URL}${ACTIVITIES_PATH}?${qs}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `Garmin activities request failed (${res.status}): ${body.slice(0, 180)}`,
    );
  }

  const data: unknown = await res.json();
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of ["activities", "activityList", "data"]) {
      if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
    }
  }
  return [];
}

function normalizeActivity(
  raw: Record<string, unknown>,
): GarminActivityRow | null {
  const typeObj = raw.activityType ?? raw.activityTypeDTO ?? raw.sportType;
  let type = "Unknown";
  if (typeof typeObj === "string") type = typeObj;
  else if (typeof typeObj === "number") type = typeObj === 1 ? "running" : String(typeObj);
  else if (typeObj && typeof typeObj === "object") {
    const t = typeObj as Record<string, unknown>;
    const key = t.typeKey ?? t.typeId ?? t.name;
    type = key === 1 || key === "1" ? "running" : String(key ?? "Unknown");
  }

  const date = String(
    raw.startTimeLocal ??
      raw.startTimeGMT ??
      raw.beginTimestamp ??
      raw.startTime ??
      "",
  );
  if (!date) return null;

  const title = String(raw.activityName ?? raw.name ?? type);
  const distanceMeters = asNumber(raw.distance);
  const durationSec = asNumber(raw.duration ?? raw.elapsedDuration ?? raw.movingDuration);
  const avgHr = asNumber(raw.averageHR ?? raw.avgHR ?? raw.averageHeartRate);
  const avgSpeed = asNumber(raw.averageSpeed); // m/s

  let avgPaceSecPerKm: number | undefined;
  if (avgSpeed && avgSpeed > 0) {
    avgPaceSecPerKm = 1000 / avgSpeed;
  } else if (distanceMeters && durationSec && distanceMeters > 0) {
    avgPaceSecPerKm = durationSec / (distanceMeters / 1000);
  }

  return {
    type,
    date,
    title,
    distanceKm: distanceMeters ? distanceMeters / 1000 : undefined,
    durationSec: durationSec ?? undefined,
    avgHr: avgHr ?? undefined,
    avgPaceSecPerKm: avgPaceSecPerKm ?? undefined,
  };
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function toYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}
