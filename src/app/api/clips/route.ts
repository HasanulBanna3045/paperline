import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clips, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await db
    .select()
    .from(clips)
    .where(eq(clips.userId, user.id))
    .orderBy(desc(clips.pinned), desc(clips.createdAt));
  return NextResponse.json({ clips: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const text = String(body?.text ?? "").trim();
  if (text.length < 2) return fail("কপি করার মতো টেক্সট নেই।");

  let title = "Clip";
  if (body?.documentId) {
    const d = await db
      .select({ title: documents.title })
      .from(documents)
      .where(and(eq(documents.id, String(body.documentId)), eq(documents.userId, user.id)))
      .limit(1);
    if (d.length) title = d[0].title;
  }

  const [row] = await db
    .insert(clips)
    .values({
      userId: user.id,
      documentId: body?.documentId ? String(body.documentId) : null,
      documentTitle: title,
      page: Math.max(1, Number(body?.page) || 1),
      text: text.slice(0, 8000),
      kind: String(body?.kind ?? "copy"),
    })
    .returning();
  return NextResponse.json({ clip: row }, { status: 201 });
}
