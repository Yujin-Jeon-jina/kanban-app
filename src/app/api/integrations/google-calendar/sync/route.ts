import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { createEventFromTask } from "@/lib/google-calendar/events";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { task_id } = await req.json();
  if (!task_id) {
    return NextResponse.json({ error: "task_id required" }, { status: 400 });
  }

  const supabase = await createClient();

  // Fetch task
  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", task_id)
    .single();

  if (taskError || !task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  try {
    const { eventId, eventUrl } = await createEventFromTask(session.user.id, task);

    // Update task with Google Calendar event info
    const { data: updatedTask } = await supabase
      .from("tasks")
      .update({
        google_calendar_event_id: eventId,
        google_calendar_event_url: eventUrl,
      })
      .eq("id", task_id)
      .select()
      .single();

    return NextResponse.json({ data: updatedTask });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create event" },
      { status: 500 }
    );
  }
}
