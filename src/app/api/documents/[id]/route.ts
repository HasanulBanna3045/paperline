import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { publicDoc } from "@/lib/cols";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

async function own(user: { id: string }, id: string) {
  const rows = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
    .limit(1);
  return rows[0] ?? null;
}

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const doc = await own(user, id);
  if (!doc) return fail("ডকুমেন্ট পাওয়া যায়নি", 404);

  const body = await req.json().catch(() => ({}));
  const patch: Partial<typeof documents.$inferInsert> = { updatedAt: new Date() };
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 160);
  if (typeof body.starred === "boolean") patch.starred = body.starred;
  if (typeof body.subject === "string") patch.subject = body.subject.slice(0, 40);
  if (typeof body.accent === "string") patch.accent = body.accent;
  if (Array.isArray(body.tags)) patch.tags = body.tags.map(String).slice(0, 8);
  if (typeof body.lastPage === "number") patch.lastPage = Math.max(1, Math.min(doc.pageCount, Math.round(body.lastPage)));

  const [updated] = await db
    .update(documents)
    .set(patch)
    .where(eq(documents.id, id))
    .returning();
  return NextResponse.json({ document: publicDoc(updated) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const doc = await own(user, id);
  if (!doc) return fail("ডকুমেন্ট পাওয়া যায়নি", 404);
  await db.delete(documents).where(eq(documents.id, id));
  return NextResponse.json({ ok: true, document: { ...doc, fileData: "", extractedText: "" } });
}
