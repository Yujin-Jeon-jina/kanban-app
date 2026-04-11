"use client";

import useSWR from "swr";
import type { WorkspaceMember } from "@/types";

const fetcher = (url: string) =>
  fetch(url).then((r) => r.json().then((d) => d.data));

export function useWorkspaceUsers(workspaceId: string) {
  const { data, mutate } = useSWR<WorkspaceMember[]>(
    workspaceId ? `/api/users?workspace_id=${workspaceId}` : null,
    fetcher
  );

  return { members: data ?? [], mutate };
}
