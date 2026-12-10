import { NextResponse } from "next/server";
import { asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, decks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await db
    .select({
      id: decks.id,
      title: decks.title,
      subject: decks.subject,
      documentId: decks.documentId,
      accent: decks.accent,
      createdAt: decks.createdAt,
      total: sql<number>`count(${cards.id})::int`,
      seen: sql<number>`count(case when ${cards.reviews} > 0 then 1 end)::int`,
      mastered: sql<number>`count(case when ${cards.box} >= 4 then 1 end)::int`,
    })
    .from(decks)
    .leftJoin(cards, eq(cards.deckId, decks.id))
    .where(eq(decks.userId, user.id))
    .groupBy(decks.id)
    .orderBy(desc(decks.createdAt));
  return NextResponse.json({ decks: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? "").trim();
  if (title.length < 2) return fail("ডেকের নাম দিতে হবে।");
  const [deck] = await db
    .insert(decks)
    .values({
      userId: user.id,
      title,
      subject: String(body?.subject ?? "General"),
      documentId: body?.documentId ?? null,
      accent: String(body?.accent ?? "#22d3ee"),
    })
    .returning();
  return NextResponse.json({ deck }, { status: 201 });
}
