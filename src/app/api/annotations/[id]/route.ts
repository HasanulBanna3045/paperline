import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { annotations } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Partial<typeof annotations.$inferInsert> = {};
  if (typeof body.note === "string") patch.note = body.note.slice(0, 4000);
  if (typeof body.color === "string") patch.color = body.color;
  if (typeof body.type === "string") patch.type = body.type;
  if (Array.isArray(body.rects)) patch.rects = body.rects;

  const rows = await db
    .update(annotations)
    .set(patch)
    .where(and(eq(annotations.id, id), eq(annotations.userId, user.id)))
    .returning();
  if (!rows.length) return fail("অ্যানোটেশন পাওয়া যায়নি", 404);
  return NextResponse.json({ annotation: rows[0] });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rows = await db
    .delete(annotations)
    .where(and(eq(annotations.id, id), eq(annotations.userId, user.id)))
    .returning();
  if (!rows.length) return fail("অ্যানোটেশন পাওয়া যায়নি", 404);
  return NextResponse.json({ annotation: rows[0] });
}
