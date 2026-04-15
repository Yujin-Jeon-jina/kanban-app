import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { z } from "zod";

const schema = z.object({
  new_owner_id: z.string().min(1),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: workspaceId } = await params;
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const { new_owner_id } = parsed.data;
  const supabase = createServiceClient();

  // Verify requester is current owner
  const { data: currentMembership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", session.user.id)
    .single();

  if (currentMembership?.role !== "owner") {
    return NextResponse.json({ error: "Only the owner can transfer ownership" }, { status: 403 });
  }

  // Verify new owner is a member of this workspace
  const { data: newOwnerMembership } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", new_owner_id)
    .single();

  if (!newOwnerMembership) {
    return NextResponse.json({ error: "User is not a member of this workspace" }, { status: 400 });
  }

  // Promote new owner, demote current owner to admin
  await supabase
    .from("workspace_members")
    .update({ role: "owner" })
    .eq("workspace_id", workspaceId)
    .eq("user_id", new_owner_id);

  await supabase
    .from("workspace_members")
    .update({ role: "admin" })
    .eq("workspace_id", workspaceId)
    .eq("user_id", session.user.id);

  // Update workspaces.owner_id
  await supabase
    .from("workspaces")
    .update({ owner_id: new_owner_id })
    .eq("id", workspaceId);

  return NextResponse.json({ data: { success: true } });
}
