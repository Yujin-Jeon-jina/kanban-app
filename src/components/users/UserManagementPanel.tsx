"use client";

import { useState } from "react";
import { UserPlus, Trash2, Pencil, Check, X, Crown } from "lucide-react";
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
  workspaceName: string;
  currentUserId: string;
  currentUserRole: WorkspaceMember["role"];
}

export function UserManagementPanel({
  workspaceId,
  workspaceName,
  currentUserId,
  currentUserRole,
}: UserManagementPanelProps) {
  const { members, mutate } = useWorkspaceUsers(workspaceId);
  const [showInvite, setShowInvite] = useState(false);
  const canManage = currentUserRole === "owner" || currentUserRole === "admin";

  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(workspaceName);
  const [isSavingName, setIsSavingName] = useState(false);

  async function handleSaveName() {
    if (!nameInput.trim() || nameInput === workspaceName) {
      setIsEditingName(false);
      return;
    }
    setIsSavingName(true);
    await fetch(`/api/workspaces/${workspaceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameInput.trim() }),
    });
    setIsSavingName(false);
    setIsEditingName(false);
    // Refresh the page to reflect the new name in TopNav
    window.location.reload();
  }

  async function handleRemove(userId: string) {
    if (!window.confirm("이 멤버를 워크스페이스에서 제거하시겠습니까?")) return;
    await fetch(`/api/users/${userId}?workspace_id=${workspaceId}`, {
      method: "DELETE",
    });
    mutate();
  }

  async function handleTransferOwner(userId: string, userName: string) {
    if (!window.confirm(`${userName}님에게 오너 권한을 이관하시겠습니까?\n이관 후 본인은 관리자로 변경됩니다.`)) return;
    const res = await fetch(`/api/workspaces/${workspaceId}/transfer-owner`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ new_owner_id: userId }),
    });
    if (res.ok) {
      window.location.reload();
    }
  }

  return (
    <div className="space-y-6">
      {/* Workspace name */}
      <div className="rounded-xl border bg-white p-5">
        <p className="mb-2 text-xs font-medium text-gray-500 uppercase tracking-wide">워크스페이스 이름</p>
        {isEditingName ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveName();
                if (e.key === "Escape") { setNameInput(workspaceName); setIsEditingName(false); }
              }}
              className="flex-1 rounded-md border px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSaveName}
              disabled={isSavingName}
              className="rounded-md p-1.5 text-green-600 hover:bg-green-50"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              onClick={() => { setNameInput(workspaceName); setIsEditingName(false); }}
              className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-900">{nameInput}</span>
            {canManage && (
              <button
                onClick={() => setIsEditingName(true)}
                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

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
              {currentUserRole === "owner" && member.user_id !== currentUserId && member.role !== "owner" && (
                <button
                  onClick={() => handleTransferOwner(member.user_id, member.user.name)}
                  className="rounded p-1 text-gray-400 hover:bg-amber-50 hover:text-amber-500"
                  title="오너 이관"
                >
                  <Crown className="h-4 w-4" />
                </button>
              )}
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
