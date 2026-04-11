import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { listUpcomingEvents } from "@/lib/google-calendar/events";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const events = await listUpcomingEvents(session.user.id);
    return NextResponse.json({ data: events });
  } catch (err) {
    // Return empty array if Google Calendar is not connected
    if (err instanceof Error && err.message.includes("not connected")) {
      return NextResponse.json({ data: [] });
    }
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
