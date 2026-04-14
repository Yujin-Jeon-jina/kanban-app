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

async function getAssigneeWebhooks(taskId: string) {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("task_assignees")
    .select("user_id, user_integrations!inner(slack_webhook_url, slack_notify_assigned)")
    .eq("task_id", taskId);
  return data ?? [];
}

async function getActorProfile(actorId: string): Promise<User | undefined> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", actorId)
    .single();
  return data ?? undefined;
}

export async function sendTaskAssignedNotifications(
  task: Task,
  assigneeIds: string[],
  actorId: string
) {
  const supabase = createServiceClient();
  const actor = await getActorProfile(actorId);

  const { data: integrations } = await supabase
    .from("user_integrations")
    .select("user_id, slack_webhook_url, slack_notify_assigned")
    .in("user_id", assigneeIds)
    .eq("slack_notify_assigned", true)
    .not("slack_webhook_url", "is", null);

  if (!integrations) return;

  const message = taskAssignedMessage(task, actor);
  await Promise.allSettled(
    integrations
      .filter((i) => i.slack_webhook_url)
      .map((i) => sendSlackMessage(i.slack_webhook_url!, message))
  );
}

export async function sendStatusChangedNotification(
  task: Task,
  oldStatus: TaskStatus,
  newStatus: TaskStatus,
  actorId: string
) {
  const supabase = createServiceClient();
  const actor = await getActorProfile(actorId);

  // Get all assignees' Slack webhooks
  const { data: assignees } = await supabase
    .from("task_assignees")
    .select("user_id")
    .eq("task_id", task.id);

  if (!assignees?.length) return;

  const userIds = assignees.map((a) => a.user_id);
  const { data: integrations } = await supabase
    .from("user_integrations")
    .select("slack_webhook_url, slack_notify_status_change")
    .in("user_id", userIds)
    .eq("slack_notify_status_change", true)
    .not("slack_webhook_url", "is", null);

  if (!integrations) return;

  const message = statusChangedMessage(task, oldStatus, newStatus, actor);
  await Promise.allSettled(
    integrations
      .filter((i) => i.slack_webhook_url)
      .map((i) => sendSlackMessage(i.slack_webhook_url!, message))
  );
}

export async function sendDueDateReminders() {
  const supabase = createServiceClient();

  // Find tasks with due_date within next 25 hours that haven't been reminded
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
    const userIds = task.assignees?.map((a: { user_id: string }) => a.user_id) ?? [];
    if (!userIds.length) continue;

    const { data: integrations } = await supabase
      .from("user_integrations")
      .select("slack_webhook_url")
      .in("user_id", userIds)
      .not("slack_webhook_url", "is", null);

    if (!integrations?.length) continue;

    const message = dueDateReminderMessage(task as Task);
    await Promise.allSettled(
      integrations
        .filter((i) => i.slack_webhook_url)
        .map((i) => sendSlackMessage(i.slack_webhook_url!, message))
    );

    // Mark reminder as sent
    await supabase
      .from("tasks")
      .update({ slack_reminder_sent_at: new Date().toISOString() })
      .eq("id", task.id);

    reminded++;
  }

  return { reminded };
}
