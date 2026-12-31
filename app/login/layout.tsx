import { AdminProvider } from '@/lib/admin-context';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Entrar', robots: { index: false, follow: false } };

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      {children}
    </AdminProvider>
  );
}
