"use client";

import { useState } from "react";
import useSWR from "swr";
import { ArchiveRestore, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/users/UserAvatar";
import { formatDateTime, cn } from "@/lib/utils";
import { PRIORITY_COLORS, PRIORITY_LABELS } from "@/types";
import type { Task } from "@/types";

const fetcher = (url: string) =>
  fetch(url).then((r) => r.json().then((d) => d.data));

interface ArchiveViewProps {
  workspaceId: string;
}

export function ArchiveView({ workspaceId }: ArchiveViewProps) {
  const { data: tasks, mutate } = useSWR<Task[]>(
    workspaceId ? `/api/tasks?workspace_id=${workspaceId}&archived=true` : null,
    fetcher
  );

  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleRestore(taskId: string) {
    setLoadingId(taskId);
    await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: false }),
    });
    mutate();
    setLoadingId(null);
  }

  async function handleDelete(taskId: string) {
    if (!window.confirm("영구 삭제하시겠습니까? 복구할 수 없습니다.")) return;
    setLoadingId(taskId);
    await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    mutate();
    setLoadingId(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">아카이브</h1>
        <p className="mt-1 text-sm text-gray-500">
          아카이브된 태스크 {tasks?.length ?? 0}개
        </p>
      </div>

      {!tasks || tasks.length === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-xl border border-dashed bg-gray-50">
          <p className="text-sm text-gray-400">아카이브된 태스크가 없습니다</p>
        </div>
      ) : (
        <div className="divide-y rounded-xl border bg-white">
          {tasks.map((task) => (
            <div key={task.id} className="flex items-center gap-4 p-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-gray-900 truncate">
                    {task.title}
                  </span>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {task.status}
                  </Badge>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-xs font-medium shrink-0",
                      PRIORITY_COLORS[task.priority]
                    )}
                  >
                    {PRIORITY_LABELS[task.priority]}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-gray-400">
                  {task.due_date && <span>마감: {formatDateTime(task.due_date)}</span>}
                  {task.assignees && task.assignees.length > 0 && (
                    <div className="flex items-center gap-1">
                      {task.assignees.slice(0, 3).map((a) => (
                        <UserAvatar key={a.user_id} user={a.user} size="sm" />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRestore(task.id)}
                  disabled={loadingId === task.id}
                  className="gap-1.5 text-gray-600 hover:text-gray-900"
                >
                  <ArchiveRestore className="h-4 w-4" />
                  복원
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(task.id)}
                  disabled={loadingId === task.id}
                  className="text-red-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
