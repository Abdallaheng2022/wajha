import { NextResponse, type NextRequest } from "next/server";

// Optimistic check only (cookie present?) to avoid flashing the dashboard to logged-out visitors.
// Real authorization happens in every API handler via requireUser().
export function proxy(req: NextRequest) {
  if (!req.cookies.has("wajha_session")) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
}

export const config = { matcher: ["/dashboard/:path*"] };
