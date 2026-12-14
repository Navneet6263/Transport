import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'srl_session';

const first = (v: string | null) => v?.split(',')[0]?.trim() || null;

/**
 * Absolute URL on the site the visitor actually used. `req.url` carries the address
 * Next listens on (e.g. localhost:3050), which is wrong behind Nginx or any proxy.
 */
function publicUrl(req: NextRequest, path: string): URL {
  const host = first(req.headers.get('x-forwarded-host')) ?? first(req.headers.get('host')) ?? req.nextUrl.host;
  const proto = first(req.headers.get('x-forwarded-proto')) ?? req.nextUrl.protocol.replace(':', '');
  return new URL(path, `${proto}://${host}`);
}

/**
 * Fast redirect for signed-out visitors. This only checks that a cookie exists –
 * the API validates the token on every request, so it is not the security boundary.
 */
export function middleware(req: NextRequest) {
  const hasSession = req.cookies.has(SESSION_COOKIE);
  const { pathname } = req.nextUrl;
  const onLogin = pathname === '/login';

  if (!hasSession && !onLogin) {
    const url = publicUrl(req, '/login');
    if (pathname !== '/') url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  if (hasSession && (onLogin || pathname === '/')) {
    return NextResponse.redirect(publicUrl(req, '/dashboard'));
  }
  return NextResponse.next();
}

export const config = {
  // Skip API proxy, Next internals and static files.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|.*\\.(?:png|jpg|svg|webp)$).*)'],
};
