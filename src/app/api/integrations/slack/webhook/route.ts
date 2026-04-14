import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { sendSlackMessage } from "@/lib/slack/client";

async function getUserWorkspace(userId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", userId)
    .order("joined_at")
    .limit(1)
    .single();
  return data;
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const membership = await getUserWorkspace(session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }
  if (!["owner", "admin"].includes(membership.role)) {
    return NextResponse.json(
      { error: "관리자만 Slack을 설정할 수 있습니다." },
      { status: 403 }
    );
  }

  const { webhook_url, notify_assigned, notify_status_change, notify_due_date_hours } =
    await req.json();

  if (!webhook_url) {
    return NextResponse.json({ error: "webhook_url required" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const updateData: Record<string, unknown> = { slack_webhook_url: webhook_url };
  if (notify_assigned !== undefined) updateData.slack_notify_assigned = notify_assigned;
  if (notify_status_change !== undefined) updateData.slack_notify_status_change = notify_status_change;
  if (notify_due_date_hours !== undefined) updateData.slack_notify_due_date_hours = notify_due_date_hours;

  const { error } = await supabase
    .from("workspaces")
    .update(updateData)
    .eq("id", membership.workspace_id);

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

  const membership = await getUserWorkspace(session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const supabase = createServiceClient();
  const { data } = await supabase
    .from("workspaces")
    .select("slack_webhook_url")
    .eq("id", membership.workspace_id)
    .single();

  if (!data?.slack_webhook_url) {
    return NextResponse.json({ error: "Slack not configured" }, { status: 400 });
  }

  const result = await sendSlackMessage(data.slack_webhook_url, {
    text: "✅ 칸반보드 Slack 연동 테스트 메시지입니다.",
  });

  return NextResponse.json({ data: result });
}
