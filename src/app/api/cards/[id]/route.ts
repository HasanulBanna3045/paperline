import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  if (typeof body.front === "string" && body.front.trim()) patch.front = body.front.slice(0, 1500);
  if (typeof body.back === "string" && body.back.trim()) patch.back = body.back.slice(0, 3000);
  if (typeof body.grade === "number") {
    const good = body.grade >= 2;
    patch.reviews = sql`${cards.reviews} + 1`;
    patch.box = good
      ? sql`least(5, ${cards.box} + 1)`
      : sql`greatest(1, ${cards.box} - 1)`;
    if (!good) patch.lapses = sql`${cards.lapses} + 1`;
    patch.lastReviewed = new Date();
  }
  const rows = await db
    .update(cards)
    .set(patch as Partial<typeof cards.$inferInsert>)
    .where(and(eq(cards.id, id), eq(cards.userId, user.id)))
    .returning();
  if (!rows.length) return fail("কার্ড পাওয়া যায়নি", 404);
  return NextResponse.json({ card: rows[0] });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rows = await db
    .delete(cards)
    .where(and(eq(cards.id, id), eq(cards.userId, user.id)))
    .returning();
  if (!rows.length) return fail("কার্ড পাওয়া যায়নি", 404);
  return NextResponse.json({ card: rows[0] });
}
