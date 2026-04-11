"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

export function BoardCalendarToggle() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isCalendar = pathname.startsWith("/calendar");

  function navigate(to: "board" | "calendar") {
    const params = searchParams.toString();
    router.push(`/${to}${params ? `?${params}` : ""}`);
  }

  return (
    <div className="flex rounded-lg border bg-white p-0.5">
      <button
        onClick={() => navigate("board")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
          !isCalendar
            ? "bg-gray-100 font-medium text-gray-900"
            : "text-gray-500 hover:text-gray-700"
        )}
      >
        <LayoutGrid className="h-4 w-4" />
        보드
      </button>
      <button
        onClick={() => navigate("calendar")}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
          isCalendar
            ? "bg-gray-100 font-medium text-gray-900"
            : "text-gray-500 hover:text-gray-700"
        )}
      >
        <CalendarDays className="h-4 w-4" />
        캘린더
      </button>
    </div>
  );
}
