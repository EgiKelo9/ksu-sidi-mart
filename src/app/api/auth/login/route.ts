import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { attachSessionCookie } from '@/lib/auth';
import { query } from '@/lib/db';

interface UserRow {
  IDUser: number;
  Username: string;
  PasswordHash: string;
  NamaLengkap: string;
  Role: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Username dan kata sandi wajib diisi' },
        { status: 400 }
      );
    }

    const result = await query<UserRow>(
      'SELECT "IDUser", "Username", "PasswordHash", "NamaLengkap", "Role" FROM "users" WHERE "Username" = $1 LIMIT 1',
      [username]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Kredensial tidak valid' },
        { status: 401 }
      );
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.PasswordHash);

    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Kredensial tidak valid' },
        { status: 401 }
      );
    }

    const sessionPayload = {
      idUser: user.IDUser,
      username: user.Username,
      namaLengkap: user.NamaLengkap,
      role: user.Role,
    };

    const response = NextResponse.json({
      success: true,
      user: sessionPayload,
    });

    return attachSessionCookie(response, sessionPayload);
  } catch (error) {
    console.error('[POST /api/auth/login] error:', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kegagalan server saat memproses login' },
      { status: 500 }
    );
  }
}
