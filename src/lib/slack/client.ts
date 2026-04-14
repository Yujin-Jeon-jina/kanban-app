import { createServiceClient } from "@/lib/supabase/server";
import {
  taskAssignedMessage,
  statusChangedMessage,
  dueDateReminderMessage,
} from "@/lib/slack/messages";
import type { Task, TaskStatus, User } from "@/types";

export async function sendSlackMessage(
  webhookUrl: string,
  payload: object
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: text };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

async function getWorkspaceSlack(workspaceId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("workspaces")
    .select("slack_webhook_url, slack_notify_assigned, slack_notify_status_change, slack_notify_due_date_hours")
    .eq("id", workspaceId)
    .single();
  return data;
}

async function getActorProfile(actorId: string): Promise<User | undefined> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("users")
    .select("*")
    .eq("id", actorId)
    .single();
  return data ?? undefined;
}

async function getAssigneeNames(taskId: string): Promise<string[]> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("task_assignees")
    .select("user:users(name)")
    .eq("task_id", taskId);
  return (data ?? []).map((row) => {
    const u = row.user as unknown as { name: string } | null;
    return u?.name ?? "";
  }).filter(Boolean);
}

export async function sendTaskAssignedNotifications(
  task: Task,
  assigneeIds: string[],
  actorId: string
) {
  const [workspace, actor, assigneeNames] = await Promise.all([
    getWorkspaceSlack(task.workspace_id),
    getActorProfile(actorId),
    getAssigneeNames(task.id),
  ]);

  if (!workspace?.slack_webhook_url) return;
  if (workspace.slack_notify_assigned === false) return;

  const message = taskAssignedMessage(task, actor, assigneeNames);
  await sendSlackMessage(workspace.slack_webhook_url, message);
}

export async function sendStatusChangedNotification(
  task: Task,
  oldStatus: TaskStatus,
  newStatus: TaskStatus,
  actorId: string
) {
  console.log("[Slack] sendStatusChangedNotification called", { taskId: task.id, workspaceId: task.workspace_id, oldStatus, newStatus });

  const [workspace, actor, assigneeNames] = await Promise.all([
    getWorkspaceSlack(task.workspace_id),
    getActorProfile(actorId),
    getAssigneeNames(task.id),
  ]);

  console.log("[Slack] workspace slack config:", { webhookUrl: workspace?.slack_webhook_url ? "SET" : "NULL", notifyStatusChange: workspace?.slack_notify_status_change });

  if (!workspace?.slack_webhook_url) {
    console.log("[Slack] no webhook URL, skipping");
    return;
  }
  if (workspace.slack_notify_status_change === false) {
    console.log("[Slack] notify_status_change is false, skipping");
    return;
  }

  const message = statusChangedMessage(task, oldStatus, newStatus, actor, assigneeNames);
  const result = await sendSlackMessage(workspace.slack_webhook_url, message);
  console.log("[Slack] sendSlackMessage result:", result);
}

export async function sendDueDateReminders() {
  const supabase = createServiceClient();

  const soon = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();
  const now = new Date().toISOString();

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*, assignees:task_assignees(user_id)")
    .gte("due_date", now)
    .lte("due_date", soon)
    .is("slack_reminder_sent_at", null)
    .neq("status", "완료");

  if (!tasks?.length) return { reminded: 0 };

  let reminded = 0;

  for (const task of tasks) {
    const workspace = await getWorkspaceSlack(task.workspace_id);
    if (!workspace?.slack_webhook_url) continue;

    const assigneeNames = await getAssigneeNames(task.id);
    const message = dueDateReminderMessage(task as Task, assigneeNames);
    await sendSlackMessage(workspace.slack_webhook_url, message);

    await supabase
      .from("tasks")
      .update({ slack_reminder_sent_at: new Date().toISOString() })
      .eq("id", task.id);

    reminded++;
  }

  return { reminded };
}
