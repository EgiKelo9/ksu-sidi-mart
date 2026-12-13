import crypto from 'crypto';
import { NextResponse } from 'next/server';

export interface UserSession {
  idUser: number;
  username: string;
  namaLengkap: string;
  role: string;
  createdAt: number;
  lastActivity: number;
}

export type SessionVerificationResult =
  | { valid: true; session: UserSession }
  | { valid: false; reason: 'missing' | 'invalid' | 'expired' };

export const SESSION_COOKIE_NAME = 'ksu_session_token';
export const SESSION_MAX_AGE =
  Number.parseInt(process.env.SESSION_MAX_AGE_SECONDS || '1800', 10) || 1800;

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'rahasia_sesi_internal_ksu_sidi_mart_2026';
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('hex');
}

export function createSessionValue(
  session: Omit<UserSession, 'createdAt' | 'lastActivity'>,
  existingCreatedAt?: number
): string {
  const now = Date.now();
  const fullSession: UserSession = {
    ...session,
    createdAt: existingCreatedAt ?? now,
    lastActivity: now,
  };
  const payloadB64 = Buffer.from(JSON.stringify(fullSession), 'utf-8').toString('base64url');
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionVerificationResult {
  if (!token) {
    return { valid: false, reason: 'missing' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'invalid' };
  }

  const [payloadB64, receivedSig] = parts;
  if (!payloadB64 || !receivedSig) {
    return { valid: false, reason: 'invalid' };
  }

  const expectedSig = signPayload(payloadB64);
  const receivedBuf = Buffer.from(receivedSig, 'utf-8');
  const expectedBuf = Buffer.from(expectedSig, 'utf-8');

  if (
    receivedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(receivedBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf-8')
    ) as Partial<UserSession>;

    if (
      typeof parsed.idUser !== 'number' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.lastActivity !== 'number'
    ) {
      return { valid: false, reason: 'invalid' };
    }

    const inactiveMs = Date.now() - parsed.lastActivity;
    if (inactiveMs > SESSION_MAX_AGE * 1000) {
      return { valid: false, reason: 'expired' };
    }

    return {
      valid: true,
      session: {
        idUser: parsed.idUser,
        username: parsed.username,
        namaLengkap: parsed.namaLengkap || parsed.username,
        role: parsed.role || 'Staff',
        createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : parsed.lastActivity,
        lastActivity: parsed.lastActivity,
      },
    };
  } catch {
    return { valid: false, reason: 'invalid' };
  }
}

export function attachSessionCookie(
  response: NextResponse,
  session: Omit<UserSession, 'createdAt' | 'lastActivity'>,
  existingCreatedAt?: number
): NextResponse {
  const token = createSessionValue(session, existingCreatedAt);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE,
    path: '/',
    sameSite: 'lax',
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 0,
    path: '/',
    sameSite: 'lax',
  });
  return response;
}
