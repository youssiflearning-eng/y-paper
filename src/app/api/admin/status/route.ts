import { NextResponse } from "next/server";
import { identityFrom } from "@/lib/serverIdentity";
import { markHealth } from "@/lib/markHealth";
import { DAILY_CREDITS } from "@/lib/quota";
import { OWNER_EMAILS } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The admin panel's only source of data.
 *
 * Answers 404 to everyone but the owner account, so a curious visitor cannot
 * even tell that the panel exists, and never learns how many keys are in play.
 */
export async function GET(request: Request) {
  const who = await identityFrom(request);
  if (!who || !who.owner) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const health = markHealth();
  return NextResponse.json({
    owner: who.email,
    owners: OWNER_EMAILS,
    unlimited: true,
    credits: { daily: DAILY_CREDITS, countedForOthers: true },
    marking: {
      ready: health.ready,
      channels: health.channels,
      modelOverrides: health.modelOverrides,
    },
    checkedAt: Date.now(),
  });
}
