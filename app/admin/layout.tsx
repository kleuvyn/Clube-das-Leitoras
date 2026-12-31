import React from 'react';
import { redirect } from 'next/navigation';
import { AdminProvider } from '@/lib/admin-context';
import { AdminShell } from '@/components/admin/admin-shell';
import { isAuthError, requireAdminOrColaboradora } from '@/lib/auth';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAdminOrColaboradora();
  } catch (error) {
    if (isAuthError(error)) {
      redirect(error.status === 403 ? '/' : '/login');
    }
    throw error;
  }

  return (
    <AdminProvider>
      
      <AdminShell>
        {children}
      </AdminShell>
    </AdminProvider>
  );
}