import { Client } from "@notionhq/client";
import { createServiceClient } from "@/lib/supabase/server";

export async function getNotionClient(userId: string) {
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from("user_integrations")
    .select("notion_access_token, notion_database_id, notion_sync_direction")
    .eq("user_id", userId)
    .single();

  if (error || !data?.notion_access_token) {
    throw new Error("Notion not connected. Please add your Integration Token in Settings.");
  }

  const notion = new Client({ auth: data.notion_access_token });

  return {
    notion,
    databaseId: data.notion_database_id,
    syncDirection: data.notion_sync_direction,
  };
}
