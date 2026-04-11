"use client";

import { useState } from "react";
import { CalendarPlus, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Task } from "@/types";

interface AddToCalendarButtonProps {
  task: Task;
  onSync?: (updatedTask: Task) => void;
}

export function AddToCalendarButton({ task, onSync }: AddToCalendarButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (task.google_calendar_event_url) {
    return (
      <a
        href={task.google_calendar_event_url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-md border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100"
      >
        <ExternalLink className="h-3.5 w-3.5" />
        Google 캘린더에서 보기
      </a>
    );
  }

  if (!task.due_date) return null;

  async function handleSync() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/integrations/google-calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_id: task.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSync?.(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        onClick={handleSync}
        disabled={isLoading}
        className="gap-1.5 text-xs"
      >
        <CalendarPlus className="h-3.5 w-3.5" />
        {isLoading ? "추가 중..." : "Google 캘린더에 추가"}
      </Button>
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
