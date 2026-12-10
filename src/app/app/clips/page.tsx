import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clips, documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ClipsBoard } from "@/components/clips-board";

export default async function ClipsPage() {
  const user = (await getCurrentUser())!;
  const [clipRows, docRows] = await Promise.all([
    db.select().from(clips).where(eq(clips.userId, user.id)).orderBy(desc(clips.pinned), desc(clips.createdAt)),
    db
      .select({ id: documents.id, title: documents.title })
      .from(documents)
      .where(eq(documents.userId, user.id)),
  ]);
  return <ClipsBoard clips={clipRows} docs={docRows} />;
}
