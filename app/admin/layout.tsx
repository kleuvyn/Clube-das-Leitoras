import React from 'react';
import { redirect } from 'next/navigation';
import { AdminProvider } from '@/lib/admin-context';
import { AdminShell } from '@/components/admin/admin-shell';
import { isAuthError, requireAdminOrColaboradora } from '@/lib/auth';

export const dynamic = 'force-dynamic';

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