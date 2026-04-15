"use client";

import { useState } from "react";
import { Trash2, Archive, ArchiveRestore } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TaskForm } from "./TaskForm";
import { AddToCalendarButton } from "./AddToCalendarButton";
import { UserAvatar } from "@/components/users/UserAvatar";
import { formatDateTime, formatRelative, cn } from "@/lib/utils";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/types";
import type { Task, TaskStatus, CreateTaskPayload } from "@/types";

interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  defaultStatus?: TaskStatus;
  workspaceId: string;
  onSave: (data: CreateTaskPayload) => Promise<void>;
  onDelete?: () => Promise<void>;
  onArchive?: (archived: boolean) => Promise<void>;
}

export function TaskDetailModal({
  isOpen,
  onClose,
  task,
  defaultStatus,
  workspaceId,
  onSave,
  onDelete,
  onArchive,
}: TaskDetailModalProps) {
  const [isEditing, setIsEditing] = useState(!task);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTask, setCurrentTask] = useState<Task | null>(task);

  // Sync local state with prop changes
  if (task !== currentTask && task !== null) {
    setCurrentTask(task);
    setIsEditing(false);
  }

  async function handleSave(data: CreateTaskPayload) {
    setIsLoading(true);
    try {
      await onSave(data);
      setIsEditing(false);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("이 태스크를 삭제하시겠습니까?")) return;
    setIsLoading(true);
    try {
      await onDelete?.();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {task ? (isEditing ? "태스크 수정" : "태스크 상세") : "새 태스크"}
          </DialogTitle>
        </DialogHeader>

        {isEditing || !task ? (
          <TaskForm
            workspaceId={workspaceId}
            defaultValues={
              task
                ? {
                    title: task.title,
                    description: task.description ?? undefined,
                    status: task.status,
                    priority: task.priority,
                    due_date: task.due_date ?? undefined,
                    assignee_ids: task.assignees?.map((a) => a.user_id) ?? [],
                    label_ids: task.labels?.map((l) => l.id) ?? [],
                  }
                : { status: defaultStatus ?? "대기중" }
            }
            onSubmit={handleSave}
            onCancel={() => (task ? setIsEditing(false) : onClose())}
            isLoading={isLoading}
          />
        ) : (
          <div className="space-y-4">
            {/* Title */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900">{task.title}</h2>
              {task.description && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">
                  {task.description}
                </p>
              )}
            </div>

            {/* Metadata */}
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-sm">
              <div>
                <span className="text-xs text-gray-500">상태</span>
                <p className="font-medium">{task.status}</p>
              </div>
              <div>
                <span className="text-xs text-gray-500">우선순위</span>
                <p>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                      PRIORITY_COLORS[task.priority]
                    )}
                  >
                    {PRIORITY_LABELS[task.priority]}
                  </span>
                </p>
              </div>
              {task.due_date && (
                <div>
                  <span className="text-xs text-gray-500">마감일</span>
                  <p className="font-medium">{formatDateTime(task.due_date)}</p>
                </div>
              )}
              <div>
                <span className="text-xs text-gray-500">생성</span>
                <p className="text-gray-600">{formatRelative(task.created_at)}</p>
              </div>
            </div>

            {/* Assignees */}
            {task.assignees && task.assignees.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-gray-500">담당자</p>
                <div className="flex flex-wrap gap-2">
                  {task.assignees.map((a) => (
                    <div key={a.user_id} className="flex items-center gap-1.5">
                      <UserAvatar user={a.user} size="sm" />
                      <span className="text-sm text-gray-700">{a.user.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Labels */}
            {task.labels && task.labels.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs text-gray-500">라벨</p>
                <div className="flex flex-wrap gap-1.5">
                  {task.labels.map((l) => (
                    <span
                      key={l.id}
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                      style={{ backgroundColor: l.color }}
                    >
                      {l.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Google Calendar */}
            {task.due_date && (
              <div>
                <p className="mb-1.5 text-xs text-gray-500">Google 캘린더</p>
                <AddToCalendarButton
                  task={currentTask ?? task}
                  onSync={(updated) => setCurrentTask(updated)}
                />
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-between border-t pt-3">
              <div className="flex gap-2">
                {onDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDelete}
                    disabled={isLoading}
                    className="text-red-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    삭제
                  </Button>
                )}
                {onArchive && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onArchive(!task.archived)}
                    disabled={isLoading}
                    className="text-gray-500 hover:bg-gray-100"
                  >
                    {task.archived ? (
                      <><ArchiveRestore className="mr-1.5 h-4 w-4" />복원</>
                    ) : (
                      <><Archive className="mr-1.5 h-4 w-4" />아카이브</>
                    )}
                  </Button>
                )}
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" size="sm" onClick={onClose}>
                  닫기
                </Button>
                {!task.archived && (
                  <Button size="sm" onClick={() => setIsEditing(true)}>
                    수정
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
