"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, CalendarDays, Users, Zap, Archive } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/board", icon: LayoutGrid, label: "보드" },
  { href: "/calendar", icon: CalendarDays, label: "캘린더" },
  { href: "/archive", icon: Archive, label: "아카이브" },
  { href: "/settings/members", icon: Users, label: "팀원 관리" },
  { href: "/settings/integrations", icon: Zap, label: "연동 설정" },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-56 flex-col border-r bg-gray-50">
      <nav className="flex-1 space-y-1 p-3 pt-4">
        {navItems.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
              pathname.startsWith(href)
                ? "bg-white font-medium text-gray-900 shadow-sm"
                : "text-gray-600 hover:bg-white hover:text-gray-900"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
