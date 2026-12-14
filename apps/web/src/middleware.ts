import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'srl_session';

/**
 * Fast redirect for signed-out visitors. This only checks that a cookie exists –
 * the API validates the token on every request, so it is not the security boundary.
 */
export function middleware(req: NextRequest) {
  const hasSession = req.cookies.has(SESSION_COOKIE);
  const { pathname } = req.nextUrl;
  const onLogin = pathname === '/login';

  if (!hasSession && !onLogin) {
    const url = new URL('/login', req.url);
    if (pathname !== '/') url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  if (hasSession && (onLogin || pathname === '/')) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Skip API proxy, Next internals and static files.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|.*\\.(?:png|jpg|svg|webp)$).*)'],
};
