import { NextResponse } from 'next/server';
import { requireApiSession, SESSION_MAX_AGE } from '@/lib/auth';

export async function GET() {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  const now = Date.now();
  const response = NextResponse.json({
    success: true,
    user: {
      idUser: guard.session.idUser,
      username: guard.session.username,
      namaLengkap: guard.session.namaLengkap,
      role: guard.session.role,
    },
    expiresAt: now + SESSION_MAX_AGE * 1000,
    timeoutSeconds: SESSION_MAX_AGE,
  });

  return guard.withRefreshedCookie(response);
}
