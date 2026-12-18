import { NextResponse } from "next/server";

/**
 * Refuse cross-site state-changing requests when Sec-Fetch-Site is present
 * and not same-origin/none. Do not compare Origin to Host (breaks behind proxies).
 */
export function refuseCrossSiteWrite(
  request: Request,
): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === null) return null;
  if (site === "same-origin" || site === "none") return null;
  return NextResponse.json(
    { error: "Cross-site requests are not allowed." },
    { status: 403 },
  );
}
