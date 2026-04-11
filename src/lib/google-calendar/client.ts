import { google } from "googleapis";
import { createServiceClient } from "@/lib/supabase/server";

export async function getCalendarClient(userId: string) {
  const supabase = createServiceClient();

  const { data: integrations, error } = await supabase
    .from("user_integrations")
    .select(
      "google_access_token, google_refresh_token, google_token_expiry, google_calendar_id"
    )
    .eq("user_id", userId)
    .single();

  if (error || !integrations?.google_refresh_token) {
    throw new Error("Google Calendar not connected. Please reconnect via Settings.");
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );

  oauth2Client.setCredentials({
    access_token: integrations.google_access_token,
    refresh_token: integrations.google_refresh_token,
    expiry_date: integrations.google_token_expiry
      ? new Date(integrations.google_token_expiry).getTime()
      : undefined,
  });

  // Auto-persist refreshed tokens
  oauth2Client.on("tokens", async (tokens) => {
    await supabase.from("user_integrations").update({
      google_access_token: tokens.access_token,
      ...(tokens.refresh_token && { google_refresh_token: tokens.refresh_token }),
      google_token_expiry: tokens.expiry_date
        ? new Date(tokens.expiry_date).toISOString()
        : null,
      updated_at: new Date().toISOString(),
    }).eq("user_id", userId);
  });

  const calendar = google.calendar({ version: "v3", auth: oauth2Client });
  const calendarId = integrations.google_calendar_id ?? "primary";

  return { calendar, calendarId };
}
