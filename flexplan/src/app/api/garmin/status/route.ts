import { connection } from "next/server";
import { NextResponse } from "next/server";
import { isGarminKeyConfigured } from "@/lib/garmin/personal-api";

export async function GET() {
  await connection();
  return NextResponse.json({
    configured: isGarminKeyConfigured(),
  });
}
