'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit sesuai KNF-02 & BBT-03

export function SessionTimeoutWatcher({
  timeoutSeconds = 1800,
}: {
  timeoutSeconds?: number;
}) {
  const router = useRouter();
  const lastActivityRef = useRef<number>(0);
  const expiredTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    const timeoutMs =
      timeoutSeconds > 0 ? timeoutSeconds * 1000 : DEFAULT_IDLE_TIMEOUT_MS;

    lastActivityRef.current = Date.now();

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];

    for (const ev of events) {
      window.addEventListener(ev, markActivity, { passive: true });
    }

    const interval = window.setInterval(async () => {
      if (expiredTriggeredRef.current) return;
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= timeoutMs) {
        expiredTriggeredRef.current = true;
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch {
          // Lanjutkan redirect walau request gagal
        }
        router.replace('/login?expired=1');
      }
    }, 15_000);

    return () => {
      window.clearInterval(interval);
      for (const ev of events) {
        window.removeEventListener(ev, markActivity);
      }
    };
  }, [router, timeoutSeconds]);

  return null;
}
