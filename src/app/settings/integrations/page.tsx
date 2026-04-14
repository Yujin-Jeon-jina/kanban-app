import { requireAuth } from "@/lib/auth/helpers";
import { createServiceClient } from "@/lib/supabase/server";
import { TopNav } from "@/components/layout/TopNav";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { GoogleCalIntegration } from "@/components/settings/GoogleCalIntegration";
import { SlackIntegration } from "@/components/settings/SlackIntegration";
import { NotionIntegration } from "@/components/settings/NotionIntegration";
import type { User, UserIntegrations } from "@/types";

export default async function IntegrationsPage() {
  const session = await requireAuth();
  const supabase = createServiceClient();

  const u = session.user!;
  const [{ data: profile }, { data: integrations }, { data: membership }] =
    await Promise.all([
      supabase.from("users").select("*").eq("id", u.id).single(),
      supabase
        .from("user_integrations")
        .select(
          "google_refresh_token, google_calendar_id, notion_access_token, notion_database_id, notion_sync_direction, updated_at"
        )
        .eq("user_id", u.id)
        .single(),
      supabase
        .from("workspace_members")
        .select("workspace_id, role, workspace:workspaces(name, slack_webhook_url, slack_notify_assigned, slack_notify_status_change, slack_notify_due_date_hours)")
        .eq("user_id", u.id)
        .order("joined_at")
        .limit(1)
        .single(),
    ]);

  const user: User = {
    id: u.id!,
    email: u.email ?? "",
    name: profile?.name ?? u.email ?? "사용자",
    avatar_url: profile?.avatar_url ?? u.image ?? null,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  const workspace = (membership?.workspace as unknown as {
    name: string;
    slack_webhook_url: string | null;
    slack_notify_assigned: boolean;
    slack_notify_status_change: boolean;
    slack_notify_due_date_hours: number;
  } | null);

  const integ = integrations as Partial<UserIntegrations> | null;
  const isAdmin = ["owner", "admin"].includes(membership?.role ?? "");

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopNav user={user} workspaceName={workspace?.name ?? "내 워크스페이스"} />
      <div className="flex flex-1 overflow-hidden">
        <AppSidebar />
        <main className="flex-1 overflow-auto p-8">
          <div className="max-w-2xl space-y-6">
            <div>
              <h1 className="text-xl font-bold text-gray-900">연동 설정</h1>
              <p className="text-sm text-gray-500 mt-1">
                외부 서비스와 칸반보드를 연결하세요
              </p>
            </div>

            <GoogleCalIntegration
              isConnected={!!integ?.google_refresh_token}
            />

            <SlackIntegration
              currentWebhookUrl={workspace?.slack_webhook_url ?? null}
              notifyAssigned={workspace?.slack_notify_assigned ?? true}
              notifyStatusChange={workspace?.slack_notify_status_change ?? true}
              notifyDueDateHours={workspace?.slack_notify_due_date_hours ?? 24}
              isAdmin={isAdmin}
            />

            <NotionIntegration
              isConnected={!!integ?.notion_access_token}
              currentDatabaseId={integ?.notion_database_id ?? null}
              syncDirection={integ?.notion_sync_direction ?? "push"}
              lastSynced={integ?.updated_at ?? null}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
