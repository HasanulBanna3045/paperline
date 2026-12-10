import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifyToken } from "@/lib/token";

export async function middleware(req: NextRequest) {
  const session = await verifyToken(req.cookies.get(COOKIE)?.value);
  const { pathname, search } = req.nextUrl;

  if (pathname.startsWith("/app") && !session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if ((pathname === "/login" || pathname === "/signup") && session) {
    return NextResponse.redirect(new URL("/app", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/login", "/signup"],
};
