import { requireAuth } from "@/lib/auth/helpers";
import { TopNav } from "@/components/layout/TopNav";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { createServiceClient } from "@/lib/supabase/server";
import type { User } from "@/types";

export default async function BoardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuth();
  const supabase = createServiceClient();

  // Get user profile
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", session.user.id)
    .single();

  // Get first workspace
  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace:workspaces(id, name)")
    .eq("user_id", session.user.id)
    .order("joined_at")
    .limit(1)
    .single();

  const user: User = {
    id: session.user.id!,
    email: session.user.email ?? "",
    name: profile?.name ?? session.user.email ?? "사용자",
    avatar_url: profile?.avatar_url ?? session.user.image ?? null,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  const workspace = (membership?.workspace as { id: string; name: string } | null);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopNav user={user} workspaceName={workspace?.name ?? "내 워크스페이스"} />
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar />
        <main className="flex-1 overflow-auto p-6 bg-white">
          {children}
        </main>
      </div>
    </div>
  );
}
