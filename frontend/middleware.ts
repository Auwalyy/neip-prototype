import { NextResponse, type NextRequest } from 'next/server';

/**
 * Fast redirect for unauthenticated visits to /admin. This only checks that a
 * session cookie exists; the API verifies the token on every admin request.
 */
export function middleware(req: NextRequest) {
  if (!req.cookies.has('neip_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
