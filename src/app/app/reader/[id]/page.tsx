import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { aiMessages, annotations, clips, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { publicDoc } from "@/lib/cols";
import { Reader } from "@/components/reader/reader";

export default async function ReaderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;

  const rows = await db.select().from(documents).where(and(eq(documents.id, id), eq(documents.userId, user.id))).limit(1);
  const doc = rows[0];
  if (!doc) notFound();

  const [anns, clipRows, msgRows] = await Promise.all([
    db.select().from(annotations).where(eq(annotations.documentId, id)),
    db.select().from(clips).where(eq(clips.userId, user.id)).orderBy(desc(clips.pinned), desc(clips.createdAt)).limit(80),
    db.select().from(aiMessages).where(eq(aiMessages.documentId, id)).orderBy(desc(aiMessages.createdAt)).limit(24),
  ]);

  return (
    <Reader
      doc={publicDoc(doc)}
      initialAnnotations={anns.map((a) => ({ ...a, rects: (a.rects as { x: number; y: number; w: number; h: number }[]) ?? [], createdAt: a.createdAt.toISOString() }))}
      initialClips={clipRows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))}
      initialMessages={msgRows.reverse().map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, createdAt: m.createdAt.toISOString() }))}
      hasText={!!doc.extractedText}
      initialPage={sp.p ? Number(sp.p) : undefined}
    />
  );
}
