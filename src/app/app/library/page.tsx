import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { publicDocs } from "@/lib/cols";
import { LibraryBoard } from "@/components/library";

export default async function LibraryPage() {
  const user = (await getCurrentUser())!;
  const rows = await db.select().from(documents).where(eq(documents.userId, user.id));
  return <LibraryBoard docs={publicDocs(rows)} />;
}
