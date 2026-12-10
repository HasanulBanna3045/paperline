import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { annotations, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const documentId = new URL(req.url).searchParams.get("documentId");
  const rows = await db
    .select()
    .from(annotations)
    .where(
      documentId
        ? and(eq(annotations.userId, user.id), eq(annotations.documentId, documentId))
        : eq(annotations.userId, user.id),
    );
  return NextResponse.json({ annotations: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const documentId = String(body?.documentId ?? "");
  if (!documentId || !Array.isArray(body?.rects) || !body?.type) return fail("অসম্পূর্ণ অ্যানোটেশন");

  const owned = await db
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.id, documentId), eq(documents.userId, user.id)))
    .limit(1);
  if (!owned.length) return fail("ডকুমেন্ট পাওয়া যায়নি", 404);

  const [row] = await db
    .insert(annotations)
    .values({
      userId: user.id,
      documentId,
      page: Math.max(1, Number(body.page) || 1),
      type: String(body.type),
      rects: body.rects,
      text: String(body.text ?? "").slice(0, 4000),
      color: String(body.color ?? "#fde047"),
      note: String(body.note ?? "").slice(0, 4000),
    })
    .returning();
  return NextResponse.json({ annotation: row }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const ids = (await req.json().catch(() => ({})))?.ids as string[] | undefined;
  if (!ids?.length) return fail("কোনো id দেওয়া হয়নি");
  await db
    .delete(annotations)
    .where(and(eq(annotations.userId, user.id), inArray(annotations.id, ids)));
  return NextResponse.json({ ok: true });
}
