"use client";

import { useState, useCallback } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { KanbanColumn } from "./KanbanColumn";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import { useBoardStore } from "@/store/boardStore";
import { useTasks } from "@/hooks/useTasks";
import { BOARD_COLUMNS } from "@/types";
import type { Task, TaskStatus } from "@/types";

interface KanbanBoardProps {
  workspaceId: string;
  userId: string;
  viewMode: "my" | "team";
}

export function KanbanBoard({ workspaceId, userId, viewMode }: KanbanBoardProps) {
  const { columns, setIsDragging, optimisticMove } = useBoardStore();
  const { moveTask, createTask, updateTask, deleteTask } = useTasks(
    workspaceId,
    viewMode,
    userId
  );

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [createForStatus, setCreateForStatus] = useState<TaskStatus | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      setIsDragging(false);
      const { destination, source, draggableId } = result;

      if (!destination) return;
      if (
        destination.droppableId === source.droppableId &&
        destination.index === source.index
      ) {
        return;
      }

      const fromStatus = source.droppableId as TaskStatus;
      const toStatus = destination.droppableId as TaskStatus;
      const toIndex = destination.index;

      // Apply optimistic update immediately
      optimisticMove(draggableId, fromStatus, toStatus, toIndex);

      // Persist to server
      await moveTask(draggableId, fromStatus, toStatus, toIndex, columns);
    },
    [columns, moveTask, optimisticMove, setIsDragging]
  );

  const handleTaskClick = useCallback((task: Task) => {
    setSelectedTask(task);
    setCreateForStatus(null);
    setIsModalOpen(true);
  }, []);

  const handleAddTask = useCallback((status: TaskStatus) => {
    setSelectedTask(null);
    setCreateForStatus(status);
    setIsModalOpen(true);
  }, []);

  const handleModalClose = useCallback(() => {
    setIsModalOpen(false);
    setSelectedTask(null);
    setCreateForStatus(null);
  }, []);

  const boardColumns = BOARD_COLUMNS.map((col) => ({
    ...col,
    tasks: columns[col.status] ?? [],
  }));

  return (
    <>
      <DragDropContext
        onDragStart={() => setIsDragging(true)}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {boardColumns.map((col) => (
            <KanbanColumn
              key={col.status}
              column={col}
              onTaskClick={handleTaskClick}
              onAddTask={handleAddTask}
            />
          ))}
        </div>
      </DragDropContext>

      <TaskDetailModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        task={selectedTask}
        defaultStatus={createForStatus ?? undefined}
        workspaceId={workspaceId}
        onSave={async (data) => {
          if (selectedTask) {
            await updateTask(selectedTask.id, data);
          } else {
            // In "my tasks" view, auto-assign to current user if no assignees set
            const assignee_ids =
              data.assignee_ids && data.assignee_ids.length > 0
                ? data.assignee_ids
                : viewMode === "my" && userId
                ? [userId]
                : data.assignee_ids ?? [];
            await createTask({ ...data, status: createForStatus ?? "대기중", assignee_ids });
          }
          handleModalClose();
        }}
        onDelete={async () => {
          if (selectedTask) {
            await deleteTask(selectedTask.id);
            handleModalClose();
          }
        }}
      />
    </>
  );
}
