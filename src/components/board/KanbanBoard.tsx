"use client";

import { useState, useCallback } from "react";
import { DragDropContext, type DropResult } from "@hello-pangea/dnd";
import { Archive, ExternalLink } from "lucide-react";
import { KanbanColumn } from "./KanbanColumn";
import { ArchivePanel } from "./ArchivePanel";
import { TaskDetailModal } from "@/components/task/TaskDetailModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useBoardStore } from "@/store/boardStore";
import { useTasks, useArchivedTasks } from "@/hooks/useTasks";
import { BOARD_COLUMNS } from "@/types";
import type { Task, TaskStatus } from "@/types";

const NOTION_URL =
  "https://www.notion.so/QandaCX_BizOps-34457ee8a572805c9988ff2a9d27ee51";

interface KanbanBoardProps {
  workspaceId: string;
  userId: string;
  viewMode: "my" | "team";
}

export function KanbanBoard({ workspaceId, userId, viewMode }: KanbanBoardProps) {
  const { columns, setIsDragging, optimisticMove } = useBoardStore();
  const { moveTask, createTask, updateTask, deleteTask, archiveTask } = useTasks(
    workspaceId,
    viewMode,
    userId
  );
  const { archivedTasks } = useArchivedTasks(workspaceId);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [createForStatus, setCreateForStatus] = useState<TaskStatus | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [showDoneNotice, setShowDoneNotice] = useState(false);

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

      if (toStatus === "완료" && fromStatus !== "완료") {
        setShowDoneNotice(true);
      }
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
      {/* Archive toggle button */}
      <div className="mb-3 flex justify-end">
        <button
          onClick={() => setShowArchive((v) => !v)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            showArchive
              ? "bg-gray-200 text-gray-700"
              : "text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          }`}
        >
          <Archive className="h-3.5 w-3.5" />
          아카이브
          {(archivedTasks?.length ?? 0) > 0 && (
            <span className="ml-0.5 rounded-full bg-gray-400 px-1.5 py-0.5 text-[10px] text-white">
              {archivedTasks!.length}
            </span>
          )}
        </button>
      </div>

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
              onArchive={archiveTask}
            />
          ))}
          {showArchive && (
            <ArchivePanel
              workspaceId={workspaceId}
              onClose={() => setShowArchive(false)}
              onTaskClick={handleTaskClick}
            />
          )}
        </div>
      </DragDropContext>

      <Dialog open={showDoneNotice} onOpenChange={setShowDoneNotice}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>완료 처리 안내</DialogTitle>
            <DialogDescription className="pt-2 leading-relaxed">
              아래 현황 정리 페이지에서 내용 작성 및 완료 처리를 진행해 주세요.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => setShowDoneNotice(false)}>
              닫기
            </Button>
            <Button
              onClick={() => {
                window.open(NOTION_URL, "_blank");
                setShowDoneNotice(false);
              }}
              className="gap-1.5"
            >
              <ExternalLink className="h-4 w-4" />
              현황 정리 한판 바로가기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        onArchive={async (archived) => {
          if (selectedTask) {
            await updateTask(selectedTask.id, { archived });
            handleModalClose();
          }
        }}
      />
    </>
  );
}
