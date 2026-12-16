'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  BarChart2,
  Hexagon,
  Home,
  LogOut,
  Menu,
  Upload,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  userName: string;
  userRole: string;
}

const NAV_ITEMS = [
  { label: 'Beranda', href: '/', icon: Home },
  { label: 'Penjualan', href: '/penjualan', icon: BarChart2 },
  { label: 'Stok Barang', href: '/stok-barang', icon: Hexagon },
  { label: 'Tambah Data', href: '/tambah-data', icon: Upload },
];

export function Sidebar({ userName, userRole }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const initial = (userName || 'S').trim().charAt(0).toUpperCase();

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0] w-[248px]">
      {/* Brand Header */}
      <div className="flex items-center justify-between pl-5 pr-4 pt-5 pb-4">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
        >
          <BrandLogo size="md" />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[#0F172A] leading-tight truncate">
              KSU SIDI MART
            </p>
            <p className="text-xs font-normal text-[#475569] leading-tight mt-0.5 truncate">
              Business Intelligence
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#475569] hover:bg-slate-100 cursor-pointer"
          aria-label="Tutup navigasi"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-1 space-y-1" aria-label="Navigasi Utama">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-3 h-11 px-3.5 rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                isActive
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                  : 'text-[#475569] font-medium hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#2563EB]' : 'text-[#475569]'
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Profile & Full-Width Outlined Logout Footer */}
      <div className="p-4 space-y-3">
        <div className="h-px w-full bg-[#E2E8F0]" />
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8] font-semibold text-sm shrink-0">
            {initial}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate leading-tight">
              {userName}
            </p>
            <p className="text-xs text-[#475569] truncate mt-0.5 leading-tight">
              {userRole === 'Staff' ? 'Staff Koperasi' : userRole}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-label="Keluar dari sistem"
          className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg border border-[#64748B] bg-white text-sm font-medium text-[#0F172A] hover:bg-slate-50 hover:border-[#DC2626] hover:text-[#DC2626] transition-colors disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-white border-b border-[#E2E8F0] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <BrandLogo size="sm" />
          <span className="text-sm font-bold text-[#0F172A]">KSU SIDI MART</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E2E8F0] text-[#475569] hover:bg-slate-50 cursor-pointer"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>
    </>
  );
}
