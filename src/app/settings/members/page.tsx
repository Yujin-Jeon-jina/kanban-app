import { requireAuth } from "@/lib/auth/helpers";
import { createServiceClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/layout/TopNav";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { UserManagementPanel } from "@/components/users/UserManagementPanel";
import type { User, WorkspaceMember } from "@/types";

export default async function MembersSettingsPage() {
  const session = await requireAuth();
  const supabase = createServiceClient();

  const u = session.user!;
  const { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("id", u.id)
    .single();

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, workspace:workspaces(name)")
    .eq("user_id", u.id)
    .order("joined_at")
    .limit(1)
    .single();

  const user: User = {
    id: u.id!,
    email: u.email ?? "",
    name: profile?.name ?? u.email ?? "사용자",
    avatar_url: profile?.avatar_url ?? u.image ?? null,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  const workspace = (membership?.workspace as unknown as { name: string } | null);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopNav user={user} workspaceName={workspace?.name ?? "내 워크스페이스"} />
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar />
        <main className="flex-1 overflow-auto p-8">
          <UserManagementPanel
            workspaceId={membership?.workspace_id ?? ""}
            workspaceName={workspace?.name ?? "내 워크스페이스"}
            currentUserId={session.user!.id!}
            currentUserRole={(membership?.role as WorkspaceMember["role"]) ?? "member"}
          />
        </main>
      </div>
    </div>
  );
}
