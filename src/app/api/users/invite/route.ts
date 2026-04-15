import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/server";
import { inviteUserSchema } from "@/lib/validations/user";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspace_id");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspace_id required" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = inviteUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { email, role } = parsed.data;
  const supabase = await createClient();
  const serviceClient = createServiceClient();

  // Check if current user has admin/owner rights
  const { data: currentMember } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", session.user.id)
    .single();

  if (!currentMember || !["owner", "admin"].includes(currentMember.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const normalizedEmail = email.toLowerCase();

  // Look up user in the public users table by email (normalized)
  const { data: existingUser } = await serviceClient
    .from("users")
    .select("id")
    .eq("email", normalizedEmail)
    .single();

  if (existingUser) {
    // User already signed up — add to workspace
    const { error: memberError } = await serviceClient
      .from("workspace_members")
      .upsert(
        { workspace_id: workspaceId, user_id: existingUser.id, role },
        { onConflict: "workspace_id,user_id" }
      );

    if (memberError) {
      return NextResponse.json({ error: memberError.message }, { status: 500 });
    }

    // Clean up empty personal workspace if the user owns one
    // (created automatically on first login, now redundant after joining a team)
    const { data: personalWorkspace } = await serviceClient
      .from("workspaces")
      .select("id")
      .eq("owner_id", existingUser.id)
      .neq("id", workspaceId)
      .single();

    if (personalWorkspace) {
      const [{ count: taskCount }, { count: memberCount }] = await Promise.all([
        serviceClient
          .from("tasks")
          .select("*", { count: "exact", head: true })
          .eq("workspace_id", personalWorkspace.id),
        serviceClient
          .from("workspace_members")
          .select("*", { count: "exact", head: true })
          .eq("workspace_id", personalWorkspace.id),
      ]);

      // Only delete if workspace is empty (no tasks) and user is the sole member
      if ((taskCount ?? 0) === 0 && (memberCount ?? 0) <= 1) {
        await serviceClient
          .from("workspace_members")
          .delete()
          .eq("workspace_id", personalWorkspace.id);
        await serviceClient
          .from("workspaces")
          .delete()
          .eq("id", personalWorkspace.id);
      }
    }

    return NextResponse.json({ data: { userId: existingUser.id, invited: false } });
  }

  // User hasn't signed up yet — pre-create a placeholder user row
  // When they log in via Google, auth/config.ts looks up by email and reuses this ID
  const placeholderId = crypto.randomUUID();
  const name = normalizedEmail.split("@")[0];

  const { error: createError } = await serviceClient
    .from("users")
    .insert({ id: placeholderId, email: normalizedEmail, name });

  if (createError) {
    return NextResponse.json({ error: createError.message }, { status: 500 });
  }

  const { error: memberError } = await serviceClient
    .from("workspace_members")
    .insert({ workspace_id: workspaceId, user_id: placeholderId, role });

  if (memberError) {
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  return NextResponse.json({ data: { userId: placeholderId, invited: true } });
}
