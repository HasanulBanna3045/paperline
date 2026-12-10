import { count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { annotations, cards, clips, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { SettingsForm } from "@/components/settings-form";

export default async function SettingsPage() {
  const user = (await getCurrentUser())!;
  const [[docs], [anns], [cl], [cd], [bytes]] = await Promise.all([
    db.select({ n: count() }).from(documents).where(eq(documents.userId, user.id)),
    db.select({ n: count() }).from(annotations).where(eq(annotations.userId, user.id)),
    db.select({ n: count() }).from(clips).where(eq(clips.userId, user.id)),
    db.select({ n: count() }).from(cards).where(eq(cards.userId, user.id)),
    db.select({ n: sql<number>`coalesce(sum(${documents.sizeBytes}),0)::int` }).from(documents).where(eq(documents.userId, user.id)),
  ]);
  const clipRows = await db
    .select({ id: clips.id, text: clips.text, documentTitle: clips.documentTitle, page: clips.page })
    .from(clips)
    .where(eq(clips.userId, user.id));

  return (
    <SettingsForm
      user={{ name: user.name, email: user.email, accent: user.accent }}
      counts={{ documents: docs.n, annotations: anns.n, clips: cl.n, cards: cd.n, bytes: bytes.n }}
      clips={clipRows}
    />
  );
}
