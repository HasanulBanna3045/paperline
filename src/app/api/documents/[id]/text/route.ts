import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** Stores the text layer the browser extracted, so the Study AI can retrieve from it. */
export async function PUT(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const pages = body?.pages;
  if (!Array.isArray(pages)) return fail("page array লাগবে");
  const text = pages
    .map((p, i) => `## Page ${i + 1}\n${String(p ?? "").replace(/\s+/g, " ").trim()}`)
    .join("\n\n")
    .slice(0, 400000);

  const rows = await db
    .update(documents)
    .set({ extractedText: text })
    .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
    .returning({ id: documents.id });
  if (!rows.length) return fail("ডকুমেন্ট পাওয়া যায়নি", 404);
  return NextResponse.json({ ok: true, chars: text.length });
}
