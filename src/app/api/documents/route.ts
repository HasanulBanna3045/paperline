import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { publicDoc, publicDocs } from "@/lib/cols";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

const MAX_BYTES = 25 * 1024 * 1024;
const ACCENTS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#0ea5e9", "#8b5cf6", "#f43f5e"];

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.userId, user.id))
    .orderBy(desc(documents.updatedAt));
  return NextResponse.json({ documents: publicDocs(rows) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("PDF ফাইলটা পাওয়া যায়নি।");
  if (!file.type.includes("pdf") && !file.name.toLowerCase().endsWith(".pdf")) {
    return fail("শুধু PDF ফাইল আপলোড করা যায়।");
  }
  if (file.size > MAX_BYTES) return fail("ফাইল 25MB এর বেশি — ছোট করে আবার চেষ্টা করুন।", 413);

  const bytes = Buffer.from(await file.arrayBuffer());
  let pageCount = 1;
  try {
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
    pageCount = pdf.getPageCount();
  } catch {
    return fail("ফাইলটা পড়া যায়নি — করাপ্টেড PDF হতে পারে।", 422);
  }

  const title = String(form?.get("title") ?? "").trim() || file.name.replace(/\.pdf$/i, "");
  const subject = String(form?.get("subject") ?? "General").trim() || "General";
  const tags = String(form?.get("tags") ?? "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const [doc] = await db
    .insert(documents)
    .values({
      userId: user.id,
      title,
      fileName: file.name,
      mimeType: "application/pdf",
      sizeBytes: bytes.length,
      pageCount,
      fileData: bytes.toString("base64"),
      subject,
      tags,
      accent: ACCENTS[Math.floor(Math.random() * ACCENTS.length)],
    })
    .returning();

  return NextResponse.json({ document: publicDoc(doc) }, { status: 201 });
}
