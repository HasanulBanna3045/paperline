import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { decks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Partial<typeof decks.$inferInsert> = {};
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 120);
  if (typeof body.accent === "string") patch.accent = body.accent;
  if (typeof body.subject === "string") patch.subject = body.subject;
  const rows = await db
    .update(decks)
    .set(patch)
    .where(and(eq(decks.id, id), eq(decks.userId, user.id)))
    .returning();
  if (!rows.length) return fail("ডেক পাওয়া যায়নি", 404);
  return NextResponse.json({ deck: rows[0] });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rows = await db
    .delete(decks)
    .where(and(eq(decks.id, id), eq(decks.userId, user.id)))
    .returning();
  if (!rows.length) return fail("ডেক পাওয়া যায়নি", 404);
  return NextResponse.json({ deck: rows[0] });
}
