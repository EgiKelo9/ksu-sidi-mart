import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  clearSessionCookie,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/sessionToken';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const status = verifySessionToken(token);

  if (pathname === '/login') {
    if (status.valid) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    const res = NextResponse.next();
    if (token && !status.valid) {
      clearSessionCookie(res);
    }
    return res;
  }

  if (!status.valid) {
    const loginUrl = new URL('/login', request.url);
    if (status.reason === 'expired') {
      loginUrl.searchParams.set('expired', '1');
    }
    const res = NextResponse.redirect(loginUrl);
    if (token) {
      clearSessionCookie(res);
    }
    return res;
  }

  const response = NextResponse.next();
  attachSessionCookie(
    response,
    {
      idUser: status.session.idUser,
      username: status.session.username,
      namaLengkap: status.session.namaLengkap,
      role: status.session.role,
    },
    status.session.createdAt
  );
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
