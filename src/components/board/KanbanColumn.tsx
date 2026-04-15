"use client";

import { Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { TaskCard } from "./TaskCard";
import { cn } from "@/lib/utils";
import type { Task, BoardColumn as BoardColumnType } from "@/types";

interface KanbanColumnProps {
  column: BoardColumnType;
  onTaskClick: (task: Task) => void;
  onAddTask: (status: BoardColumnType["status"]) => void;
  onArchive?: (taskId: string) => void;
}

export function KanbanColumn({ column, onTaskClick, onAddTask, onArchive }: KanbanColumnProps) {
  return (
    <div className="flex w-72 flex-shrink-0 flex-col rounded-xl bg-gray-50">
      {/* Column Header */}
      <div className="flex items-center justify-between px-3 py-3">
        <div className="flex items-center gap-2">
          <h3 className={cn("text-sm font-semibold", column.color)}>
            {column.label}
          </h3>
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-200 px-1.5 text-xs font-medium text-gray-600">
            {column.tasks.length}
          </span>
        </div>
        <button
          onClick={() => onAddTask(column.status)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-600"
          title="태스크 추가"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Drop Area */}
      <Droppable droppableId={column.status}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={cn(
              "min-h-32 flex-1 overflow-y-auto px-2 pb-2 transition-colors",
              snapshot.isDraggingOver && "bg-blue-50/50"
            )}
          >
            {column.tasks.map((task, index) => (
              <TaskCard
                key={task.id}
                task={task}
                index={index}
                onClick={onTaskClick}
                onArchive={onArchive}
              />
            ))}
            {provided.placeholder}

            {/* Empty state */}
            {column.tasks.length === 0 && !snapshot.isDraggingOver && (
              <div className="flex flex-col items-center justify-center py-8 text-xs text-gray-400">
                <p>태스크가 없습니다</p>
                <button
                  onClick={() => onAddTask(column.status)}
                  className="mt-2 rounded px-2 py-1 hover:bg-gray-200"
                >
                  + 추가
                </button>
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  );
}
