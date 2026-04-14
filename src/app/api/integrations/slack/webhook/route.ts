import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { sendSlackMessage } from "@/lib/slack/client";

async function getUserWorkspaces(userId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", userId);
  return data ?? [];
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memberships = await getUserWorkspaces(session.user.id);
  if (!memberships.length) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const adminMemberships = memberships.filter((m) =>
    ["owner", "admin"].includes(m.role)
  );
  if (!adminMemberships.length) {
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

  // Update all workspaces the user owns/admins
  const workspaceIds = adminMemberships.map((m) => m.workspace_id);
  const { error } = await supabase
    .from("workspaces")
    .update(updateData)
    .in("id", workspaceIds);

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

  const memberships = await getUserWorkspaces(session.user.id);
  if (!memberships.length) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const supabase = createServiceClient();
  const workspaceIds = memberships.map((m) => m.workspace_id);
  const { data } = await supabase
    .from("workspaces")
    .select("slack_webhook_url")
    .in("id", workspaceIds)
    .not("slack_webhook_url", "is", null)
    .limit(1)
    .single();

  if (!data?.slack_webhook_url) {
    return NextResponse.json({ error: "Slack not configured" }, { status: 400 });
  }

  const result = await sendSlackMessage(data.slack_webhook_url, {
    text: "✅ 칸반보드 Slack 연동 테스트 메시지입니다.",
  });

  return NextResponse.json({ data: result });
}
