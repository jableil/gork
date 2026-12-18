import { connection } from "next/server";
import { NextResponse } from "next/server";
import { syncFromPersonalApi } from "@/lib/garmin/personal-api";
import { refuseCrossSiteWrite } from "@/lib/request-guard";

export async function POST(request: Request) {
  await connection();
  const blocked = refuseCrossSiteWrite(request);
  if (blocked) return blocked;

  try {
    const result = await syncFromPersonalApi({ days: 60, limit: 100 });
    return NextResponse.json({
      baseline: result.baseline,
      summary: result.summary,
      usingSample: result.usingSample,
      activityCount: result.activities.length,
      recent: result.activities.slice(0, 8).map((a) => ({
        type: a.type,
        date: a.date,
        title: a.title,
        distanceKm: a.distanceKm,
        durationSec: a.durationSec,
        avgHr: a.avgHr,
      })),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Garmin sync failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
