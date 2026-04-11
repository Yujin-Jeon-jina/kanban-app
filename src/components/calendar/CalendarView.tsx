"use client";

import { useState, useCallback } from "react";
import { Calendar, dateFnsLocalizer, type View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { ko } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import { useCalendarEvents } from "@/hooks/useCalendarEvents";
import type { CalendarEvent, Task } from "@/types";

const locales = { ko };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales,
});

const MESSAGES = {
  allDay: "종일",
  previous: "이전",
  next: "다음",
  today: "오늘",
  month: "월",
  week: "주",
  day: "일",
  agenda: "일정",
  date: "날짜",
  time: "시간",
  event: "이벤트",
  noEventsInRange: "이 기간에 일정이 없습니다.",
  showMore: (total: number) => `+${total}개 더 보기`,
};

interface CalendarViewProps {
  workspaceId: string;
  userId: string;
  viewMode?: "my" | "team";
}

export function CalendarView({ workspaceId, userId, viewMode = "team" }: CalendarViewProps) {
  const { calendarEvents } = useCalendarEvents({
    workspaceId,
    viewMode,
    userId,
    includeGoogleCalendar: true,
  });

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [view, setView] = useState<View>("month");

  const handleSelectEvent = useCallback((event: CalendarEvent) => {
    if (event.source === "task" && event.resource) {
      setSelectedTask(event.resource);
      setIsModalOpen(true);
    } else if (event.source === "google_calendar") {
      // External link — handled by clicking the event
    }
  }, []);

  function eventStyleGetter(event: CalendarEvent) {
    if (event.source === "google_calendar") {
      return {
        style: {
          backgroundColor: "#4285F4",
          borderRadius: "4px",
          border: "none",
          fontSize: "11px",
        },
      };
    }
    // Task events
    const task = event.resource;
    const colors: Record<string, string> = {
      대기중: "#94a3b8",
      진행중: "#3b82f6",
      완료: "#22c55e",
      보류: "#f59e0b",
    };
    return {
      style: {
        backgroundColor: task ? colors[task.status] : "#6366f1",
        borderRadius: "4px",
        border: "none",
        fontSize: "11px",
      },
    };
  }

  return (
    <div className="h-full">
      <Calendar
        localizer={localizer}
        events={calendarEvents}
        startAccessor="start"
        endAccessor="end"
        style={{ height: "calc(100vh - 160px)" }}
        onSelectEvent={handleSelectEvent as (event: object) => void}
        eventPropGetter={eventStyleGetter as (event: object) => { style: React.CSSProperties }}
        view={view}
        onView={setView}
        messages={MESSAGES}
        culture="ko"
      />

      <TaskDetailModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedTask(null);
        }}
        task={selectedTask}
        workspaceId={workspaceId}
        onSave={async () => {
          setIsModalOpen(false);
        }}
      />
    </div>
  );
}
