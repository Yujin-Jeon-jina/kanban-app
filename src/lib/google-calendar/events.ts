import { getCalendarClient } from "./client";
import type { Task } from "@/types";

export async function listUpcomingEvents(userId: string, days = 30) {
  const { calendar, calendarId } = await getCalendarClient(userId);

  const timeMin = new Date().toISOString();
  const timeMax = new Date(
    Date.now() + days * 24 * 60 * 60 * 1000
  ).toISOString();

  const res = await calendar.events.list({
    calendarId,
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 250,
  });

  return res.data.items ?? [];
}

export async function createEventFromTask(
  userId: string,
  task: Task,
  overrideCalendarId?: string
) {
  const { calendar, calendarId } = await getCalendarClient(userId);

  if (!task.due_date) {
    throw new Error("태스크에 마감일이 설정되어 있지 않습니다.");
  }

  const start = new Date(task.due_date);
  const end = new Date(start.getTime() + 60 * 60 * 1000); // 1 hour

  const event = await calendar.events.insert({
    calendarId: overrideCalendarId ?? calendarId,
    requestBody: {
      summary: `[칸반] ${task.title}`,
      description: task.description ?? undefined,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
      colorId: task.status === "완료" ? "2" : task.status === "진행중" ? "9" : "1",
    },
  });

  return {
    eventId: event.data.id!,
    eventUrl: event.data.htmlLink!,
  };
}
