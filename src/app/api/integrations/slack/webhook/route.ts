import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { sendSlackMessage } from "@/lib/slack/client";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { webhook_url, notify_assigned, notify_status_change, notify_due_date_hours } =
    await req.json();

  if (!webhook_url) {
    return NextResponse.json({ error: "webhook_url required" }, { status: 400 });
  }

  const supabase = await createClient();
  const { error } = await supabase.from("user_integrations").upsert(
    {
      user_id: session.user.id,
      slack_webhook_url: webhook_url,
      ...(notify_assigned !== undefined && { slack_notify_assigned: notify_assigned }),
      ...(notify_status_change !== undefined && {
        slack_notify_status_change: notify_status_change,
      }),
      ...(notify_due_date_hours !== undefined && {
        slack_notify_due_date_hours: notify_due_date_hours,
      }),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data: { ok: true } });
}

// GET: Test webhook
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("user_integrations")
    .select("slack_webhook_url")
    .eq("user_id", session.user.id)
    .single();

  if (!data?.slack_webhook_url) {
    return NextResponse.json({ error: "Slack not configured" }, { status: 400 });
  }

  const result = await sendSlackMessage(data.slack_webhook_url, {
    text: "✅ 칸반보드 Slack 연동 테스트 메시지입니다.",
  });

  return NextResponse.json({ data: result });
}
