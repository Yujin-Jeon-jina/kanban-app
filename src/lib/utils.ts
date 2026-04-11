import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow, isToday, isTomorrow, isPast } from "date-fns";
import { ko } from "date-fns/locale";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date | null): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isToday(d)) return "오늘";
  if (isTomorrow(d)) return "내일";
  return format(d, "M월 d일", { locale: ko });
}

export function formatDateTime(date: string | Date | null): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return format(d, "yyyy년 M월 d일 HH:mm", { locale: ko });
}

export function formatRelative(date: string | Date | null): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, locale: ko });
}

export function isDueDatePast(date: string | null): boolean {
  if (!date) return false;
  return isPast(new Date(date));
}

export function isDueDateSoon(date: string | null, hours = 24): boolean {
  if (!date) return false;
  const d = new Date(date);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  return diff > 0 && diff <= hours * 60 * 60 * 1000;
}

/** Compute position float between two adjacent positions */
export function getPositionBetween(
  before: number | null,
  after: number | null
): number {
  if (before === null && after === null) return 1000;
  if (before === null) return (after as number) / 2;
  if (after === null) return before + 1000;
  return (before + after) / 2;
}
