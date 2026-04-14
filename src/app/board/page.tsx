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

  // Get workspace — prefer team workspaces (member/admin) over personal (owner)
  const { data: memberships } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", session.user.id)
    .order("joined_at");

  const membership = memberships
    ?.sort((a, b) => {
      // Non-owner roles (member/admin) come first → shows team workspace
      if (a.role !== "owner" && b.role === "owner") return -1;
      if (a.role === "owner" && b.role !== "owner") return 1;
      return 0;
    })
    .at(0);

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
        userId={session.user.id!}
        viewMode={viewMode}
      />
    </div>
  );
}
