"use client";

import { ArchiveRestore, CalendarDays, X } from "lucide-react";
import { UserAvatar } from "@/components/users/UserAvatar";
import { cn, formatDate, isDueDatePast } from "@/lib/utils";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/types";
import { useArchivedTasks } from "@/hooks/useTasks";
import type { Task } from "@/types";

interface ArchivePanelProps {
  workspaceId: string;
  onClose: () => void;
  onTaskClick: (task: Task) => void;
}

export function ArchivePanel({ workspaceId, onClose, onTaskClick }: ArchivePanelProps) {
  const { archivedTasks, restoreTask } = useArchivedTasks(workspaceId);

  return (
    <div className="flex w-80 flex-shrink-0 flex-col rounded-xl bg-gray-50 border border-gray-200 max-h-[calc(100vh-10rem)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-gray-500">아카이브</h3>
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-200 px-1.5 text-xs font-medium text-gray-600">
            {archivedTasks?.length ?? 0}
          </span>
        </div>
        <button
          onClick={onClose}
          className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {!archivedTasks || archivedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-xs text-gray-400">
            <p>아카이브된 태스크가 없습니다</p>
          </div>
        ) : (
          archivedTasks.map((task) => (
            <ArchivedTaskCard
              key={task.id}
              task={task}
              onRestore={restoreTask}
              onClick={onTaskClick}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ArchivedTaskCard({
  task,
  onRestore,
  onClick,
}: {
  task: Task;
  onRestore: (id: string) => void;
  onClick: (task: Task) => void;
}) {
  const duePast = isDueDatePast(task.due_date);

  return (
    <div
      className="group mb-2 rounded-lg border bg-white p-3 shadow-sm opacity-75 hover:opacity-100 transition-opacity"
    >
      {/* Labels */}
      {task.labels && task.labels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {task.labels.map((l) => (
            <span
              key={l.id}
              className="inline-block h-1.5 w-8 rounded-full"
              style={{ backgroundColor: l.color }}
              title={l.name}
            />
          ))}
        </div>
      )}

      {/* Title */}
      <p
        className="mb-2 text-sm font-medium leading-snug text-gray-600 line-clamp-2 cursor-pointer hover:text-gray-900"
        onClick={() => onClick(task)}
      >
        {task.title}
      </p>

      {/* Priority */}
      <div className="mb-2">
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
            PRIORITY_COLORS[task.priority]
          )}
        >
          {PRIORITY_LABELS[task.priority]}
        </span>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {task.due_date && (
            <span
              className={cn(
                "flex items-center gap-1 text-xs",
                duePast ? "text-red-500" : "text-gray-400"
              )}
            >
              <CalendarDays className="h-3 w-3" />
              {formatDate(task.due_date)}
            </span>
          )}
          {task.assignees && task.assignees.length > 0 && (
            <div className="flex -space-x-1">
              {task.assignees.slice(0, 2).map((a) => (
                <UserAvatar key={a.user_id} user={a.user} size="sm" className="ring-1 ring-white" />
              ))}
            </div>
          )}
        </div>

        {/* Restore button */}
        <button
          onClick={() => onRestore(task.id)}
          className="flex items-center gap-1 rounded px-1.5 py-1 text-xs text-gray-400 hover:bg-green-50 hover:text-green-600 transition-colors"
          title="완료로 복원"
        >
          <ArchiveRestore className="h-3.5 w-3.5" />
          복원
        </button>
      </div>
    </div>
  );
}
