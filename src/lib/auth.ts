import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  attachSessionCookie,
  clearSessionCookie,
  createSessionValue,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
  SessionVerificationResult,
  UserSession,
  verifySessionToken,
} from './sessionToken';

export {
  attachSessionCookie,
  clearSessionCookie,
  createSessionValue,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
  verifySessionToken,
};
export type { SessionVerificationResult, UserSession };

export async function getSessionStatus(): Promise<SessionVerificationResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getSession(): Promise<UserSession | null> {
  const status = await getSessionStatus();
  return status.valid ? status.session : null;
}

export type ApiSessionGuardResult =
  | {
      ok: true;
      session: UserSession;
      withRefreshedCookie: (res: NextResponse) => NextResponse;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireApiSession(): Promise<ApiSessionGuardResult> {
  const status = await getSessionStatus();
  if (!status.valid) {
    const isExpired = status.reason === 'expired';
    const res = NextResponse.json(
      {
        success: false,
        code: isExpired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        error: isExpired ? 'Sesi telah berakhir' : 'Autentikasi diperlukan',
      },
      { status: 401 }
    );
    clearSessionCookie(res);
    return { ok: false, response: res };
  }

  const { session } = status;
  return {
    ok: true,
    session,
    withRefreshedCookie: (res: NextResponse) =>
      attachSessionCookie(
        res,
        {
          idUser: session.idUser,
          username: session.username,
          namaLengkap: session.namaLengkap,
          role: session.role,
        },
        session.createdAt
      ),
  };
}
