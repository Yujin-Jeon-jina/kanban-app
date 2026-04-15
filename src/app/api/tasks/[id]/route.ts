import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { updateTaskSchema } from "@/lib/validations/task";
import { sendStatusChangedNotification } from "@/lib/slack/client";
import type { TaskStatus } from "@/types";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("tasks")
    .select(
      `*, assignees:task_assignees(assigned_at, user_id, user:users(*)), labels:task_labels(label:labels(*)), comments:task_comments(*, user:users(*))`
    )
    .eq("id", id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return NextResponse.json({ data });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json();
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { assignee_ids, label_ids, ...taskUpdates } = parsed.data;
  const supabase = await createClient();

  // Get current task to detect status change
  const { data: currentTask } = await supabase
    .from("tasks")
    .select("status")
    .eq("id", id)
    .single();

  const oldStatus = currentTask?.status as TaskStatus | undefined;

  const { data: task, error } = await supabase
    .from("tasks")
    .update(taskUpdates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Update assignees if provided
  if (assignee_ids !== undefined) {
    await supabase.from("task_assignees").delete().eq("task_id", id);
    if (assignee_ids.length > 0) {
      await supabase.from("task_assignees").insert(
        assignee_ids.map((uid) => ({ task_id: id, user_id: uid }))
      );
    }
  }

  // Update labels if provided
  if (label_ids !== undefined) {
    await supabase.from("task_labels").delete().eq("task_id", id);
    if (label_ids.length > 0) {
      await supabase.from("task_labels").insert(
        label_ids.map((lid) => ({ task_id: id, label_id: lid }))
      );
    }
  }

  // Send Slack notification for status change (async — don't block the response)
  if (taskUpdates.status && oldStatus && taskUpdates.status !== oldStatus) {
    sendStatusChangedNotification(task, oldStatus, taskUpdates.status, session.user.id).catch(
      (e) => console.error("[Slack] status change notification failed:", e)
    );
  }

  return NextResponse.json({ data: task });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data: { id } });
}
