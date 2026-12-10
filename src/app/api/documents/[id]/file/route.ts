import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rows = await db
    .select({ title: documents.title, fileData: documents.fileData })
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.userId, user.id)))
    .limit(1);
  const doc = rows[0];
  if (!doc?.fileData) return fail("ফাইল পাওয়া যায়নি", 404);

  const bytes = Buffer.from(doc.fileData, "base64");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.length),
      "content-disposition": `inline; filename="${encodeURIComponent(doc.title)}"`,
      "cache-control": "private, max-age=300",
    },
  });
}
