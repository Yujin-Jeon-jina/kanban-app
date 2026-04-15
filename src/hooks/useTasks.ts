"use client";

import useSWR from "swr";
import { useEffect, useCallback, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { useBoardStore } from "@/store/boardStore";
import { getPositionBetween } from "@/lib/utils";
import type { Task, TaskStatus, BoardState, CreateTaskPayload, UpdateTaskPayload } from "@/types";

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("Fetch error");
    return r.json().then((d) => d.data);
  });

export function useTasks(workspaceId: string, viewMode: "my" | "team" = "team", userId?: string) {
  const { setColumns, applyRealtimeUpdate, applyRealtimeDelete } = useBoardStore();

  // Always fetch full team data — filter client-side for "my" view (no extra API call)
  const teamUrl = workspaceId ? `/api/tasks?workspace_id=${workspaceId}` : null;
  const { data: allTasks, mutate } = useSWR<Task[]>(teamUrl, fetcher, {
    revalidateOnFocus: false,
  });

  const tasks = useMemo(() => {
    if (!allTasks) return undefined;
    if (viewMode === "my" && userId) {
      return allTasks.filter((t) => t.assignees?.some((a) => a.user_id === userId));
    }
    return allTasks;
  }, [allTasks, viewMode, userId]);

  // Build board state from flat task array
  useEffect(() => {
    if (!tasks) return;
    const columns: BoardState = { 대기중: [], 진행중: [], 완료: [], 보류: [] };
    for (const task of tasks) {
      columns[task.status].push(task);
    }
    setColumns(columns);
  }, [tasks, setColumns]);

  // Supabase Realtime subscription
  useEffect(() => {
    if (!workspaceId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`board:${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "tasks",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          applyRealtimeUpdate(payload.new as Task);
          mutate();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "tasks",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          applyRealtimeUpdate(payload.new as Task);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "tasks",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const old = payload.old as Partial<Task>;
          if (old.id && old.status) {
            applyRealtimeDelete(old.id, old.status);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [workspaceId, applyRealtimeUpdate, applyRealtimeDelete, mutate]);

  const moveTask = useCallback(
    async (
      taskId: string,
      fromStatus: TaskStatus,
      toStatus: TaskStatus,
      toIndex: number,
      columns: BoardState
    ) => {
      const toColumn = columns[toStatus];
      const before = toColumn[toIndex - 1]?.position ?? null;
      const after = toColumn[toIndex]?.position ?? null;
      const position = getPositionBetween(before, after);

      await fetch(`/api/tasks/${taskId}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: toStatus, position }),
      });
    },
    []
  );

  const createTask = useCallback(
    async (payload: CreateTaskPayload) => {
      const res = await fetch(`/api/tasks?workspace_id=${workspaceId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const { data } = await res.json();
      mutate();
      return data as Task;
    },
    [workspaceId, mutate]
  );

  const updateTask = useCallback(
    async (taskId: string, payload: UpdateTaskPayload) => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const { data } = await res.json();
      mutate();
      return data as Task;
    },
    [mutate]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      mutate();
    },
    [mutate]
  );

  const archiveTask = useCallback(
    async (taskId: string) => {
      await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: true }),
      });
      mutate();
    },
    [mutate]
  );

  return { tasks, moveTask, createTask, updateTask, deleteTask, archiveTask, mutate };
}

export function useArchivedTasks(workspaceId: string) {
  const url = workspaceId ? `/api/tasks?workspace_id=${workspaceId}&archived=true` : null;
  const { data: archivedTasks, mutate } = useSWR<Task[]>(url, fetcher, {
    revalidateOnFocus: false,
  });

  const restoreTask = useCallback(
    async (taskId: string) => {
      await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: false }),
      });
      mutate();
    },
    [mutate]
  );

  return { archivedTasks, restoreTask, mutate };
}

export function useViewMode() {
  return useSWR<string>("viewMode", null, { fallbackData: "team" });
}
