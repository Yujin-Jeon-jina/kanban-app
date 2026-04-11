import { getNotionClient } from "./client";
import { createServiceClient } from "@/lib/supabase/server";
import type { Task, TaskStatus } from "@/types";

// Map Kanban statuses to Notion status names
export const STATUS_TO_NOTION: Record<TaskStatus, string> = {
  대기중: "Not started",
  진행중: "In progress",
  완료: "Done",
  보류: "On Hold",
};

export const NOTION_TO_STATUS: Record<string, TaskStatus> = {
  "Not started": "대기중",
  "In progress": "진행중",
  "Done": "완료",
  "On Hold": "보류",
};

export async function pushTaskToNotion(userId: string, task: Task): Promise<string> {
  const { notion, databaseId } = await getNotionClient(userId);

  if (!databaseId) {
    throw new Error("Notion database ID not configured.");
  }

  const properties: Record<string, unknown> = {
    Name: {
      title: [{ text: { content: task.title } }],
    },
    Status: {
      status: { name: STATUS_TO_NOTION[task.status] },
    },
    Priority: {
      select: { name: task.priority },
    },
  };

  if (task.description) {
    properties["Description"] = {
      rich_text: [{ text: { content: task.description.slice(0, 2000) } }],
    };
  }

  if (task.due_date) {
    properties["Due Date"] = {
      date: { start: task.due_date },
    };
  }

  // Update existing page or create new one
  if (task.notion_page_id) {
    await notion.pages.update({
      page_id: task.notion_page_id,
      properties: properties as Parameters<typeof notion.pages.update>[0]["properties"],
    });
    return task.notion_page_id;
  } else {
    const page = await notion.pages.create({
      parent: { database_id: databaseId },
      properties: properties as Parameters<typeof notion.pages.create>[0]["properties"],
    });
    return page.id;
  }
}

export async function pullFromNotion(
  userId: string,
  workspaceId: string
): Promise<{ synced: number; created: number }> {
  const { notion, databaseId } = await getNotionClient(userId);
  const supabase = createServiceClient();

  if (!databaseId) {
    throw new Error("Notion database ID not configured.");
  }

  let synced = 0;
  let created = 0;
  let cursor: string | undefined;

  do {
    const response = await notion.databases.query({
      database_id: databaseId,
      start_cursor: cursor,
      page_size: 100,
    });

    for (const page of response.results) {
      if (!("properties" in page)) continue;

      const props = page.properties as Record<string, unknown>;
      const nameArr = (props["Name"] as { title?: Array<{ plain_text?: string }> })?.title;
      const title = nameArr?.[0]?.plain_text ?? "Untitled";

      const statusName =
        (props["Status"] as { status?: { name?: string } })?.status?.name ?? "Not started";
      const status: TaskStatus = NOTION_TO_STATUS[statusName] ?? "대기중";

      const dueDateStr =
        (props["Due Date"] as { date?: { start?: string } })?.date?.start ?? null;

      // Check if task with this notion_page_id exists
      const { data: existingTask } = await supabase
        .from("tasks")
        .select("id")
        .eq("notion_page_id", page.id)
        .single();

      if (existingTask) {
        await supabase
          .from("tasks")
          .update({ title, status, due_date: dueDateStr })
          .eq("id", existingTask.id);
        synced++;
      } else {
        // Create new task
        const { data: member } = await supabase
          .from("workspace_members")
          .select("user_id")
          .eq("user_id", userId)
          .eq("workspace_id", workspaceId)
          .single();

        if (!member) continue;

        await supabase.from("tasks").insert({
          workspace_id: workspaceId,
          title,
          status,
          due_date: dueDateStr,
          created_by: userId,
          notion_page_id: page.id,
          position: Date.now(),
        });
        created++;
      }
    }

    cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined;
  } while (cursor);

  return { synced, created };
}

export async function syncAllTasksToNotion(
  userId: string,
  workspaceId: string
): Promise<{ synced: number }> {
  const supabase = createServiceClient();

  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .eq("workspace_id", workspaceId);

  if (!tasks?.length) return { synced: 0 };

  let synced = 0;
  for (const task of tasks) {
    try {
      const pageId = await pushTaskToNotion(userId, task as Task);
      if (!task.notion_page_id) {
        await supabase
          .from("tasks")
          .update({ notion_page_id: pageId })
          .eq("id", task.id);
      }
      synced++;
    } catch {
      // Skip failed tasks
    }
  }

  return { synced };
}
