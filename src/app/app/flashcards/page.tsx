import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { cards, decks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { Flashcards } from "@/components/flashcards";

export default async function FlashcardsPage() {
  const user = (await getCurrentUser())!;
  const [deckRows, cardRows] = await Promise.all([
    db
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
      .orderBy(desc(decks.createdAt)),
    db.select().from(cards).where(eq(cards.userId, user.id)).orderBy(desc(cards.createdAt)),
  ]);

  return (
    <Flashcards
      decks={deckRows.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() }))}
      cards={cardRows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString(), lastReviewed: c.lastReviewed?.toISOString() ?? null }))}
    />
  );
}
