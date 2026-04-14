import { requireAuth } from "@/lib/auth/helpers";
import { KanbanBoard } from "@/components/board/KanbanBoard";
import { createServiceClient } from "@/lib/supabase/server";

interface BoardPageProps {
  searchParams: Promise<{ view?: string }>;
}

export default async function BoardPage({ searchParams }: BoardPageProps) {
  const session = await requireAuth();
  const { view } = await searchParams;
  const viewMode = view === "my" ? "my" : "team";

  const supabase = createServiceClient();

  // Get first workspace for user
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
    <div className="h-full">
      <KanbanBoard
        workspaceId={membership.workspace_id}
        userId={session.user!.id!}
        viewMode={viewMode}
      />
    </div>
  );
}
