import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import type { User } from "@/db/schema";
import { COOKIE, signToken, verifyToken, type SessionPayload } from "./token";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function checkPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** Sets the session cookie (call from a Route Handler). */
export async function startSession(user: User) {
  const payload: SessionPayload = { uid: user.id, email: user.email, name: user.name };
  const token = await signToken(payload);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** Current session user, or null. Memoised per request. */
export const getCurrentUser = cache(async () => {
  const store = await cookies();
  const session = await verifyToken(store.get(COOKIE)?.value);
  if (!session) return null;
  const rows = await db.select().from(users).where(eq(users.id, session.uid)).limit(1);
  return rows[0] ?? null;
});

export function emailValid(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
