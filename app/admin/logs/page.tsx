import React from 'react';
import { redirect } from 'next/navigation';
import AdminForbidden from '../forbidden';
import fs from 'fs';
import path from 'path';
import { isAuthError, requireAdmin } from '@/lib/auth';

export default async function AdminLogsPage() {
  try {
    await requireAdmin();
  } catch (err) {
    if (isAuthError(err)) {
      if (err.status === 403) return <AdminForbidden />;
      redirect('/login');
    }
    console.error('Erro ao ler logs:', err);
    return (
      <div className="p-6">
        <p>Erro ao carregar logs.</p>
      </div>
    );
  }

  try {
    const logPath = path.join(process.cwd(), 'logs', 'admin-access.log');
    if (!fs.existsSync(logPath)) {
      return (
        <div className="p-6">
          <h1 className="text-2xl font-semibold mb-4">Logs de acesso</h1>
          <p className="text-sm text-gray-600">Arquivo de logs não encontrado.</p>
        </div>
      );
    }

    const content = fs.readFileSync(logPath, 'utf8');
    const lines = content.trim() === '' ? [] : content.trim().split('\n').slice(-500).reverse();

    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold mb-4">Logs de Acesso Admin</h1>
        <div className="bg-black text-white rounded p-4 overflow-auto max-h-[60vh]">
          <pre className="text-xs leading-tight">{lines.join('\n')}</pre>
        </div>
      </div>
    );
  } catch (err) {
    console.error('Erro ao ler logs:', err);
    return (
      <div className="p-6">
        <p>Erro ao carregar logs.</p>
      </div>
    );
  }
}
