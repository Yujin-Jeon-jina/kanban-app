import { requireAuth } from "@/lib/auth/helpers";
import { createServiceClient } from "@/lib/supabase/server";
import { CalendarView } from "@/components/calendar/CalendarView";

interface CalendarPageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const session = await requireAuth();
  const { view } = await searchParams;
  const viewMode = view === "my" ? "my" : "team";

  const supabase = createServiceClient();

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", session.user!.id)
    .order("joined_at")
    .limit(1)
    .single();

  if (!membership) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-gray-500">워크스페이스를 찾을 수 없습니다.</p>
      </div>
    );
  }

  return (
    <CalendarView
      workspaceId={membership.workspace_id}
      userId={session.user!.id!}
      viewMode={viewMode}
    />
  );
}
