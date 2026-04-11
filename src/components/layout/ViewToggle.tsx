"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Users, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function ViewToggle() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view") ?? "team";

  function setView(view: "team" | "my") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", view);
    router.push(`?${params.toString()}`);
  }

  return (
    <div className="flex rounded-lg border bg-white p-0.5">
      <button
        onClick={() => setView("team")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
          currentView === "team"
            ? "bg-gray-100 font-medium text-gray-900"
            : "text-gray-500 hover:text-gray-700"
        )}
      >
        <Users className="h-4 w-4" />
        팀 전체
      </button>
      <button
        onClick={() => setView("my")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
          currentView === "my"
            ? "bg-gray-100 font-medium text-gray-900"
            : "text-gray-500 hover:text-gray-700"
        )}
      >
        <User className="h-4 w-4" />
        내 태스크
      </button>
    </div>
  );
}
