'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdmin } from '@/lib/admin-context';
import { Button } from '@/components/ui/button';
import { Lock, Mail, ArrowRight } from 'lucide-react';

export function AdminLogin() {
  const { login } = useAdmin();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const user = await login(email, password);
      if (user?.mustChangePassword) {
        router.push('/nova-senha');
      } else {
        router.push('/admin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-mail ou senha incorretos');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 flex-col relative overflow-hidden bg-[#86C7C6] text-[#122D34]">
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#D5EFED]/70 rounded-full pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-[#F7F1E6]/50 rounded-full pointer-events-none" />

      <div className="w-full max-w-md z-10 space-y-6">
        <div className="text-center space-y-2">
          <span className="inline-block px-4 py-1.5 rounded-full bg-white/70 text-[#2E6F73] text-[10px] font-extrabold uppercase tracking-[0.28em]">
            Curadoria &amp; Gestão
          </span>
          <h1 className="text-4xl font-extrabold uppercase tracking-tight text-[#122D34]">
            Clube <span className="text-[#2E6F73]">Admin</span>
          </h1>
          <p className="text-[#122D34]/75 text-xs font-semibold">
            Acesso restrito para administração e colaboradoras
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border-2 border-[#D5EFED] rounded-[2.2rem] p-8 md:p-10 shadow-[0_24px_60px_rgba(18,45,52,0.16)] space-y-6"
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[#2E6F73] text-[10px] font-extrabold uppercase tracking-widest ml-1">
                <Mail size={14} /> E-mail
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                disabled={loading}
                required
                className="w-full bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl px-5 py-3.5 text-[#122D34] placeholder:text-[#122D34]/35 focus:outline-none focus:ring-2 focus:ring-[#86C7C6] transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-[#2E6F73] text-[10px] font-extrabold uppercase tracking-widest ml-1">
                <Lock size={14} /> Senha
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={loading}
                required
                className="w-full bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl px-5 py-3.5 text-[#122D34] placeholder:text-[#122D34]/35 focus:outline-none focus:ring-2 focus:ring-[#86C7C6] transition-all"
              />
            </div>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-600 text-xs font-semibold text-center">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-14 bg-[#2E6F73] hover:bg-[#122D34] text-white font-bold uppercase tracking-widest rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
            {loading ? 'Validando...' : (
              <>
                Entrar no Painel <ArrowRight size={18} />
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-[#122D34]/70 text-[11px] font-semibold tracking-wide">
          Ambiente restrito às administradoras do Clube das Leitoras
        </p>
        <div className="text-center">
          <a href="/recuperar-senha" className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#2E6F73] hover:text-[#122D34] transition-colors">
            Esqueci minha senha
          </a>
        </div>
      </div>
    </div>
  );
}