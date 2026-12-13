import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: 'Sesi berhasil diakhiri',
  });
  return clearSessionCookie(response);
}
