import { jwtVerify, SignJWT } from "jose";

export const COOKIE = "pl_session";

const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "paperline_local_dev_secret_do_not_ship",
);

export type SessionPayload = { uid: string; email: string; name: string };

export async function signToken(payload: SessionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret);
}

export async function verifyToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (typeof payload.uid !== "string") return null;
    return {
      uid: payload.uid,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
    };
  } catch {
    return null;
  }
}
