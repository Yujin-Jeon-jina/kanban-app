"use client";

import Link from "next/link";
import { Settings, LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { ViewToggle } from "./ViewToggle";
import { BoardCalendarToggle } from "./BoardCalendarToggle";
import { UserAvatar } from "@/components/users/UserAvatar";
import type { User } from "@/types";

interface TopNavProps {
  user: User;
  workspaceName: string;
}

export function TopNav({ user, workspaceName }: TopNavProps) {
  return (
    <header className="flex h-14 items-center justify-between border-b bg-white px-4 shadow-sm">
      {/* Left: workspace name */}
      <div className="flex items-center gap-3">
        <Link href="/board" className="text-base font-bold text-gray-900 hover:text-gray-700">
          {workspaceName}
        </Link>
      </div>

      {/* Center: view toggles */}
      <div className="flex items-center gap-2">
        <ViewToggle />
        <BoardCalendarToggle />
      </div>

      {/* Right: user menu */}
      <div className="flex items-center gap-2">
        <Link
          href="/settings/integrations"
          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          title="설정"
        >
          <Settings className="h-5 w-5" />
        </Link>

        <div className="flex items-center gap-2 rounded-md p-1">
          <UserAvatar user={user} size="sm" />
          <span className="text-sm text-gray-700">{user.name}</span>
        </div>

        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          title="로그아웃"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
