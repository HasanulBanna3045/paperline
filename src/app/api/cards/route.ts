import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cards, decks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const deckId = new URL(req.url).searchParams.get("deckId");
  const rows = await db
    .select()
    .from(cards)
    .where(and(eq(cards.userId, user.id), deckId ? eq(cards.deckId, deckId) : undefined))
    .orderBy(asc(cards.createdAt));
  return NextResponse.json({ cards: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const front = String(body?.front ?? "").trim();
  const back = String(body?.back ?? "").trim();
  if (!front || !back) return fail("প্রশ্ন আর উত্তর দুটাই লাগবে।");

  let deckId = body?.deckId ? String(body.deckId) : null;
  if (deckId) {
    const owned = await db
      .select({ id: decks.id })
      .from(decks)
      .where(and(eq(decks.id, deckId), eq(decks.userId, user.id)))
      .limit(1);
    if (!owned.length) deckId = null;
  }
  if (!deckId) {
    const [d] = await db
      .insert(decks)
      .values({ userId: user.id, title: "My deck", subject: "General", accent: "#22d3ee" })
      .returning();
    deckId = d.id;
  }

  const [card] = await db
    .insert(cards)
    .values({ userId: user.id, deckId, front, back, source: String(body?.source ?? "manual") })
    .returning();
  return NextResponse.json({ card }, { status: 201 });
}
