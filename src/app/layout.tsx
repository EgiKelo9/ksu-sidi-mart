import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'KSU SIDI Mart — Business Intelligence',
  description:
    'Sistem Business Intelligence dengan Metode OLAP dan K-Means Clustering untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
