import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { fail, unauthorized } from "@/lib/api";

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const patch: Partial<typeof users.$inferInsert> = {};
  if (typeof body.name === "string" && body.name.trim().length >= 2) patch.name = body.name.trim().slice(0, 60);
  if (typeof body.accent === "string" && /^#[0-9a-f]{6}$/i.test(body.accent)) patch.accent = body.accent;
  if (!Object.keys(patch).length) return fail("কিছু পরিবর্তন নেই");

  const [updated] = await db.update(users).set(patch).where(eq(users.id, user.id)).returning();
  return NextResponse.json({
    user: { id: updated.id, name: updated.name, email: updated.email, accent: updated.accent },
  });
}
