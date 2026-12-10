import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);
export const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });
export const unauthorized = () => fail("Sign in required", 401);

export async function requireUser() {
  const user = await getCurrentUser();
  return user;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
