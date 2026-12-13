import { redirect } from 'next/navigation';
import { getSession, SESSION_MAX_AGE } from '@/lib/auth';
import { Sidebar } from '@/components/layout/Sidebar';
import { SessionTimeoutWatcher } from '@/components/layout/SessionTimeoutWatcher';

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC]">
      <Sidebar userName={session.namaLengkap} userRole={session.role} />
      <SessionTimeoutWatcher timeoutSeconds={SESSION_MAX_AGE} />
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-7 w-full">
        {children}
      </main>
    </div>
  );
}
