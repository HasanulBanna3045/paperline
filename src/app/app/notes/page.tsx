import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { annotations, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { NotesBoard } from "@/components/notes-board";
import type { Ann } from "@/lib/client";

export default async function NotesPage() {
  const user = (await getCurrentUser())!;
  const [rows, docs] = await Promise.all([
    db.select().from(annotations).where(eq(annotations.userId, user.id)).orderBy(desc(annotations.createdAt)),
    db.select({ id: documents.id, title: documents.title, accent: documents.accent }).from(documents).where(eq(documents.userId, user.id)),
  ]);
  const anns: Ann[] = rows.map((a) => ({
    ...a,
    rects: (a.rects as { x: number; y: number; w: number; h: number }[]) ?? [],
    createdAt: a.createdAt.toISOString(),
  }));
  return <NotesBoard annotations={anns} docs={docs} />;
}
