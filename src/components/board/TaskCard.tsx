"use client";

import { Draggable } from "@hello-pangea/dnd";
import { Archive, CalendarDays, MessageSquare } from "lucide-react";
import { UserAvatar } from "@/components/users/UserAvatar";
import { cn, formatDate, isDueDatePast, isDueDateSoon } from "@/lib/utils";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/types";
import type { Task } from "@/types";

interface TaskCardProps {
  task: Task;
  index: number;
  onClick: (task: Task) => void;
  onArchive?: (taskId: string) => void;
}

export function TaskCard({ task, index, onClick, onArchive }: TaskCardProps) {
  const duePast = isDueDatePast(task.due_date);
  const dueSoon = !duePast && isDueDateSoon(task.due_date);

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onClick(task)}
          className={cn(
            "group relative mb-2 cursor-pointer rounded-lg border bg-white p-3 shadow-sm transition-shadow hover:shadow-md",
            snapshot.isDragging && "rotate-1 shadow-lg ring-2 ring-blue-400"
          )}
        >
          {/* Archive button — 완료 컬럼에서만 표시 */}
          {task.status === "완료" && onArchive && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onArchive(task.id);
              }}
              className="absolute right-2 top-2 hidden rounded p-0.5 text-gray-300 hover:bg-gray-100 hover:text-gray-500 group-hover:flex"
              title="아카이브"
            >
              <Archive className="h-3.5 w-3.5" />
            </button>
          )}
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
          <p className="mb-2 text-sm font-medium leading-snug text-gray-800 line-clamp-3">
            {task.title}
          </p>

          {/* Priority badge */}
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
            {/* Due date */}
            {task.due_date ? (
              <span
                className={cn(
                  "flex items-center gap-1 text-xs",
                  duePast && "text-red-600 font-medium",
                  dueSoon && "text-amber-600 font-medium",
                  !duePast && !dueSoon && "text-gray-500"
                )}
              >
                <CalendarDays className="h-3 w-3" />
                {formatDate(task.due_date)}
              </span>
            ) : (
              <span />
            )}

            {/* Assignees */}
            {task.assignees && task.assignees.length > 0 && (
              <div className="flex -space-x-1">
                {task.assignees.slice(0, 3).map((a) => (
                  <UserAvatar key={a.user_id} user={a.user} size="sm" className="ring-1 ring-white" />
                ))}
                {task.assignees.length > 3 && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-[10px] font-medium text-gray-600 ring-1 ring-white">
                    +{task.assignees.length - 3}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Comment indicator */}
          {task.comments && task.comments.length > 0 && (
            <div className="mt-2 flex items-center gap-1 text-xs text-gray-400">
              <MessageSquare className="h-3 w-3" />
              <span>{task.comments.length}</span>
            </div>
          )}
        </div>
      )}
    </Draggable>
  );
}
