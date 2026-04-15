import { requireAuth } from "@/lib/auth/helpers";
import { createServiceClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/layout/TopNav";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { ArchiveView } from "@/components/archive/ArchiveView";
import type { User } from "@/types";

export default async function ArchivePage() {
  const session = await requireAuth();
  const supabase = createServiceClient();

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase.from("user_profiles").select("*").eq("id", session.user.id).single(),
    supabase
      .from("workspace_members")
      .select("workspace_id, role, workspace:workspaces(name)")
      .eq("user_id", session.user.id)
      .order("joined_at"),
  ]);

  const membership = memberships
    ?.sort((a, b) => {
      if (a.role !== "owner" && b.role === "owner") return -1;
      if (a.role === "owner" && b.role !== "owner") return 1;
      return 0;
    })
    .at(0);

  const user: User = {
    id: session.user.id!,
    email: session.user.email ?? "",
    name: profile?.name ?? session.user.email ?? "사용자",
    avatar_url: profile?.avatar_url ?? session.user.image ?? null,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  const workspace = membership?.workspace as { name: string } | null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopNav user={user} workspaceName={workspace?.name ?? "내 워크스페이스"} />
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar />
        <main className="flex-1 overflow-auto p-8">
          <ArchiveView workspaceId={membership?.workspace_id ?? ""} />
        </main>
      </div>
    </div>
  );
}
