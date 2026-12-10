import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { checkPassword, emailValid, hashPassword, startSession } from "@/lib/auth";
import { fail } from "@/lib/api";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return fail("Malformed request");
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const password = String(body.password ?? "");

  if (!emailValid(email)) return fail("ইমেইল ঠিকভাবে লিখুন।");
  if (name.length < 2) return fail("নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
  if (password.length < 8) return fail("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দরকার।");

  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) return fail("এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট হয়েছে। লগইন করুন।", 409);

  const [user] = await db
    .insert(users)
    .values({ email, name, passwordHash: await hashPassword(password), accent: "#6366f1" })
    .returning();

  await startSession(user);
  return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name } });
}
