"use client";

import { useState } from "react";
import { UserPlus, Trash2 } from "lucide-react";
import { UserAvatar } from "./UserAvatar";
import { InviteUserForm } from "./InviteUserForm";
import { Button } from "@/components/ui/button";
import { useWorkspaceUsers } from "@/hooks/useWorkspaceUsers";
import type { WorkspaceMember } from "@/types";

const ROLE_LABELS: Record<WorkspaceMember["role"], string> = {
  owner: "오너",
  admin: "관리자",
  member: "멤버",
};

interface UserManagementPanelProps {
  workspaceId: string;
  currentUserId: string;
  currentUserRole: WorkspaceMember["role"];
}

export function UserManagementPanel({
  workspaceId,
  currentUserId,
  currentUserRole,
}: UserManagementPanelProps) {
  const { members, mutate } = useWorkspaceUsers(workspaceId);
  const [showInvite, setShowInvite] = useState(false);
  const canManage = currentUserRole === "owner" || currentUserRole === "admin";

  async function handleRemove(userId: string) {
    if (!window.confirm("이 멤버를 워크스페이스에서 제거하시겠습니까?")) return;
    await fetch(`/api/users/${userId}?workspace_id=${workspaceId}`, {
      method: "DELETE",
    });
    mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">팀원 관리</h2>
          <p className="text-sm text-gray-500">{members.length}명의 팀원</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowInvite((v) => !v)} size="sm" className="gap-1.5">
            <UserPlus className="h-4 w-4" />
            팀원 초대
          </Button>
        )}
      </div>

      {showInvite && (
        <div className="rounded-xl border bg-gray-50 p-4">
          <InviteUserForm
            workspaceId={workspaceId}
            onSuccess={() => {
              setShowInvite(false);
              mutate();
            }}
            onCancel={() => setShowInvite(false)}
          />
        </div>
      )}

      <div className="divide-y rounded-xl border bg-white">
        {members.map((member) => (
          <div key={member.user_id} className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <UserAvatar user={member.user} size="md" />
              <div>
                <p className="text-sm font-medium text-gray-900">{member.user.name}</p>
                <p className="text-xs text-gray-500">{member.user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                {ROLE_LABELS[member.role]}
              </span>
              {canManage && member.user_id !== currentUserId && member.role !== "owner" && (
                <button
                  onClick={() => handleRemove(member.user_id)}
                  className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                  title="제거"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
