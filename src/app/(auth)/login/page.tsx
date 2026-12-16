'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isExpired = searchParams.get('expired') === '1';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdminHelp, setShowAdminHelp] = useState(false);

  const hasError = Boolean(errorMsg);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        setErrorMsg(
          data.error && data.error !== 'Kredensial tidak valid'
            ? data.error
            : 'Kredensial tidak valid. Periksa kembali username atau kata sandi Anda.'
        );
        setLoading(false);
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setErrorMsg('Gagal terhubung ke server autentikasi. Coba lagi.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-[488px] bg-white border border-[#E2E8F0] rounded-xl p-8 shadow-[0_12px_24px_-4px_rgba(15,23,42,0.12),0_4px_8px_-2px_rgba(15,23,42,0.06)]">
        {/* Identitas KSU SIDI Mart */}
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo size="lg" />
          <h1 className="text-[28px] leading-[36px] font-semibold text-[#0F172A] tracking-tight mt-1">
            Selamat datang di
            <br />
            KSU SIDI Mart
          </h1>
          <p className="text-sm leading-5 text-[#475569]">
            Sistem analisis penjualan dan stok untuk staf KSU SIDI Mart
          </p>
        </div>

        {/* Notifikasi Sesi Berakhir atau Galat Autentikasi */}
        <div className="mt-5" aria-live="polite">
          {isExpired && !errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-3 text-sm text-[#92400E]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
              <span>Sesi telah berakhir. Silakan masuk kembali untuk melanjutkan.</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-sm text-[#991B1B]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Formulir Masuk */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="username"
              className="block text-sm font-semibold text-[#0F172A]"
            >
              Username
            </label>
            <div className="relative">
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                disabled={loading}
                aria-invalid={hasError}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Contoh: staf01"
                className={`w-full h-11 rounded-lg px-3.5 text-sm transition-colors focus:outline-none disabled:bg-[#F1F5F9] disabled:text-[#475569] disabled:border-[#E2E8F0] disabled:cursor-not-allowed ${
                  hasError
                    ? 'border-2 border-[#DC2626] bg-white text-[#0F172A] pr-10 focus:ring-2 focus:ring-red-200'
                    : 'border border-[#64748B] bg-white text-[#0F172A] placeholder:text-[#475569] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25'
                }`}
              />
              {hasError && (
                <AlertTriangle
                  className="w-4 h-4 text-[#DC2626] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-[#0F172A]"
            >
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={loading}
                aria-invalid={hasError}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Masukkan kata sandi"
                className={`w-full h-11 rounded-lg pl-3.5 text-sm transition-colors focus:outline-none disabled:bg-[#F1F5F9] disabled:text-[#475569] disabled:border-[#E2E8F0] disabled:cursor-not-allowed ${
                  hasError
                    ? 'border-2 border-[#DC2626] bg-white text-[#0F172A] pr-20 focus:ring-2 focus:ring-red-200'
                    : 'border border-[#64748B] bg-white text-[#0F172A] placeholder:text-[#475569] pr-12 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25'
                }`}
              />
              <div className="absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                {hasError && (
                  <AlertTriangle
                    className="w-4 h-4 text-[#DC2626] mr-1 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="group relative w-10 h-10 rounded-lg flex items-center justify-center text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 disabled:opacity-50 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                  )}
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md bg-[#0F172A] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    {showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:bg-[#2563EB]/65 disabled:cursor-not-allowed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Memproses</span>
              </>
            ) : (
              <span>Masuk</span>
            )}
          </button>

          <div className="flex items-center justify-center gap-1 text-xs text-[#0F172A] pt-0.5">
            <span>Lupa kata sandi?</span>
            <button
              type="button"
              onClick={() => setShowAdminHelp((v) => !v)}
              className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs"
            >
              Hubungi admin koperasi
            </button>
          </div>

          {showAdminHelp && (
            <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF] text-center leading-relaxed">
              Pemulihan kata sandi dikelola oleh pengurus/admin internal KSU SIDI Mart. Hubungi
              admin koperasi untuk pengaturan ulang akun staf.
            </div>
          )}
        </form>

        <div className="h-px w-full bg-[#E2E8F0] my-5" />

        <p className="text-[13px] leading-[19px] text-[#475569] text-center">
          Akses khusus staf internal. Sesi berakhir otomatis setelah 30 menit tidak aktif.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#475569] text-sm">
          Memuat halaman masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
