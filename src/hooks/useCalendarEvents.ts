"use client";

import useSWR from "swr";
import { useMemo } from "react";
import type { Task, CalendarEvent } from "@/types";

const fetcher = (url: string) =>
  fetch(url).then((r) => r.json().then((d) => d.data));

interface UseCalendarEventsOptions {
  workspaceId: string;
  viewMode?: "my" | "team";
  userId?: string;
  includeGoogleCalendar?: boolean;
}

export function useCalendarEvents({
  workspaceId,
  viewMode = "team",
  userId,
  includeGoogleCalendar = true,
}: UseCalendarEventsOptions) {
  const taskParams = new URLSearchParams({ workspace_id: workspaceId });
  if (viewMode === "my" && userId) taskParams.set("assignee_id", userId);

  const { data: tasks } = useSWR<Task[]>(
    workspaceId ? `/api/tasks?${taskParams}` : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const { data: googleEvents } = useSWR<
    Array<{ id: string; summary: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string } }>
  >(
    includeGoogleCalendar ? "/api/integrations/google-calendar/events" : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    const events: CalendarEvent[] = [];

    // Add tasks with due dates
    if (tasks) {
      for (const task of tasks) {
        if (!task.due_date) continue;
        const start = new Date(task.due_date);
        const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour duration
        events.push({
          id: `task-${task.id}`,
          title: task.title,
          start,
          end,
          allDay: false,
          source: "task",
          resource: task,
        });
      }
    }

    // Add Google Calendar events
    if (googleEvents) {
      for (const ev of googleEvents) {
        const startStr = ev.start.dateTime ?? ev.start.date ?? "";
        const endStr = ev.end.dateTime ?? ev.end.date ?? "";
        if (!startStr) continue;
        events.push({
          id: `google-${ev.id}`,
          title: `📅 ${ev.summary}`,
          start: new Date(startStr),
          end: new Date(endStr || startStr),
          allDay: !ev.start.dateTime,
          source: "google_calendar",
          googleEventId: ev.id,
        });
      }
    }

    return events;
  }, [tasks, googleEvents]);

  return { calendarEvents };
}
