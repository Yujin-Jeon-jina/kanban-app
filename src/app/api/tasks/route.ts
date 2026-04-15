import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { createTaskSchema } from "@/lib/validations/task";
import { sendTaskAssignedNotifications } from "@/lib/slack/client";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspace_id");
  const status = searchParams.get("status");
  const assigneeId = searchParams.get("assignee_id");

  if (!workspaceId) {
    return NextResponse.json({ error: "workspace_id required" }, { status: 400 });
  }

  const supabase = await createClient();

  const showArchived = searchParams.get("archived") === "true";

  let query = supabase
    .from("tasks")
    .select(
      `*, assignees:task_assignees(assigned_at, user_id, user:users(*)), labels:task_labels(label:labels(*))`
    )
    .eq("workspace_id", workspaceId)
    .eq("archived", showArchived)
    .order("position", { ascending: true });

  if (status) query = query.eq("status", status);
  if (assigneeId) {
    const { data: assigneeTasks } = await supabase
      .from("task_assignees")
      .select("task_id")
      .eq("user_id", assigneeId);
    const taskIds = assigneeTasks?.map((t) => t.task_id) ?? [];
    if (taskIds.length === 0) {
      return NextResponse.json({ data: [] });
    }
    query = query.in("id", taskIds);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspace_id");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspace_id required" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { assignee_ids, label_ids, ...taskData } = parsed.data;
  const supabase = await createClient();

  // Get max position for the target column
  const { data: maxPosData } = await supabase.rpc("get_column_max_position", {
    p_workspace_id: workspaceId,
    p_status: taskData.status,
  });

  const { data: task, error } = await supabase
    .from("tasks")
    .insert({
      ...taskData,
      workspace_id: workspaceId,
      created_by: session.user.id,
      position: maxPosData ?? 1000,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Insert assignees
  if (assignee_ids.length > 0) {
    await supabase.from("task_assignees").insert(
      assignee_ids.map((uid) => ({ task_id: task.id, user_id: uid }))
    );
  }

  // Insert labels
  if (label_ids.length > 0) {
    await supabase.from("task_labels").insert(
      label_ids.map((lid) => ({ task_id: task.id, label_id: lid }))
    );
  }

  // Send Slack notifications asynchronously
  if (assignee_ids.length > 0) {
    sendTaskAssignedNotifications(task, assignee_ids, session.user.id).catch(
      console.error
    );
  }

  // Fetch full task with relations
  const { data: fullTask } = await supabase
    .from("tasks")
    .select(
      `*, assignees:task_assignees(assigned_at, user_id, user:users(*)), labels:task_labels(label:labels(*))`
    )
    .eq("id", task.id)
    .single();

  return NextResponse.json({ data: fullTask }, { status: 201 });
}
