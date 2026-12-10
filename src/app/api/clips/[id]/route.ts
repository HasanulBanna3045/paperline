import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { clips } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Partial<typeof clips.$inferInsert> = {};
  if (typeof body.note === "string") patch.note = body.note.slice(0, 2000);
  if (typeof body.text === "string") patch.text = body.text.slice(0, 8000);
  if (typeof body.pinned === "boolean") patch.pinned = body.pinned;

  const rows = await db
    .update(clips)
    .set(patch)
    .where(and(eq(clips.id, id), eq(clips.userId, user.id)))
    .returning();
  if (!rows.length) return fail("Clip পাওয়া যায়নি", 404);
  return NextResponse.json({ clip: rows[0] });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rows = await db
    .delete(clips)
    .where(and(eq(clips.id, id), eq(clips.userId, user.id)))
    .returning();
  if (!rows.length) return fail("Clip পাওয়া যায়নি", 404);
  return NextResponse.json({ clip: rows[0] });
}
