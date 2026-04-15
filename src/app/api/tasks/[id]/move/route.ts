import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { moveTaskSchema } from "@/lib/validations/task";
import { sendStatusChangedNotification } from "@/lib/slack/client";
import type { TaskStatus } from "@/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = moveTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { status, position } = parsed.data;
  const supabase = await createClient();

  // Get current status to detect change
  const { data: currentTask } = await supabase
    .from("tasks")
    .select("status")
    .eq("id", id)
    .single();

  const oldStatus = currentTask?.status as TaskStatus | undefined;

  const { data: task, error } = await supabase
    .from("tasks")
    .update({ status, position })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  console.log("[move] oldStatus:", oldStatus, "newStatus:", status, "task.workspace_id:", task?.workspace_id);

  // Notify on status change (async — don't block the response)
  if (oldStatus && oldStatus !== status) {
    sendStatusChangedNotification(task, oldStatus, status, session.user.id).catch(
      (e) => console.error("[Slack] move notification failed:", e)
    );
  }

  return NextResponse.json({ data: task });
}
