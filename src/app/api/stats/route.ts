import { NextResponse } from "next/server";
import { count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { annotations, cards, clips, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { unauthorized } from "@/lib/api";
import { publicDocs } from "@/lib/cols";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const uid = user.id;
  const week = new Date(Date.now() - 7 * 864e5);

  const [docRows, annRows, clipRows, cardRows, dueRows, subjRows, recentDocs, recentClips, recentAnns] =
    await Promise.all([
      db.select({ n: count() }).from(documents).where(eq(documents.userId, uid)),
      db.select({ n: count() }).from(annotations).where(eq(annotations.userId, uid)),
      db.select({ n: count() }).from(clips).where(eq(clips.userId, uid)),
      db.select({ n: count() }).from(cards).where(eq(cards.userId, uid)),
      db
        .select({ n: count() })
        .from(cards)
        .where(sql`${cards.userId} = ${uid} and ${cards.lastReviewed} is null`),
      db
        .select({ subject: documents.subject, n: count() })
        .from(documents)
        .where(eq(documents.userId, uid))
        .groupBy(documents.subject)
        .orderBy(desc(count())),
      db.select().from(documents).where(eq(documents.userId, uid)).orderBy(desc(documents.updatedAt)).limit(4),
      db.select().from(clips).where(eq(clips.userId, uid)).orderBy(desc(clips.createdAt)).limit(5),
      db.select().from(annotations).where(eq(annotations.userId, uid)).orderBy(desc(annotations.createdAt)).limit(6),
    ]);

  const weekClips = await db
    .select({ n: count() })
    .from(clips)
    .where(sql`${clips.userId} = ${uid} and ${clips.createdAt} >= ${week.toISOString()}`);

  return NextResponse.json({
    stats: {
      documents: docRows[0].n,
      annotations: annRows[0].n,
      clips: clipRows[0].n,
      cards: cardRows[0].n,
      newCards: dueRows[0].n,
      weekClips: weekClips[0].n,
      subjects: subjRows,
    },
    recentDocuments: publicDocs(recentDocs),
    recentClips,
    recentAnnotations: recentAnns,
  });
}
