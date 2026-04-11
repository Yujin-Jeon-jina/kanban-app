import { NextRequest, NextResponse } from "next/server";
import { sendDueDateReminders } from "@/lib/slack/client";

export async function GET(req: NextRequest) {
  // Verify cron secret
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendDueDateReminders();
  return NextResponse.json({ data: result });
}
