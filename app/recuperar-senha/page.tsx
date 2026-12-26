"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Loader2, Mail, ArrowRight, ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Informe seu e-mail para que possamos enviar a senha temporária.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-temp-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Não foi possível processar sua solicitação.');
        return;
      }
      setMessage('Se o e-mail estiver registrado e ativo, você receberá uma nova senha temporária em até alguns minutos.');
    } catch {
      setError('Erro de conexão. Tente novamente em instantes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2FAF9] text-[#122D34] flex items-center justify-center p-4 md:p-10 relative overflow-hidden">
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,180 C280,60 560,280 860,150 C1120,40 1300,200 1440,120 L1440,0 L0,0 Z"
          fill="#D5EFED"
        />
        <path
          d="M0,740 C300,620 620,840 960,710 C1200,620 1340,760 1440,700 L1440,900 L0,900 Z"
          fill="#E2F3F1"
        />
      </svg>

      <div className="max-w-5xl w-full mx-auto grid lg:grid-cols-12 gap-10 items-center relative z-10">
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left p-2 md:p-6">
          <div className="inline-flex items-center gap-3 rounded-full bg-white px-4 py-1.5 border border-[#2E6F73]/15 shadow-xs">
            <KeyRound size={14} className="text-[#2E6F73]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#2E6F73]">
              Senha Temporária
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[#122D34]">
            Recupere
            <span className="block text-[#2E6F73] mt-1">Seu Acesso</span>
          </h1>

          <p className="text-base md:text-lg font-medium text-[#122D34]/80 leading-relaxed max-w-md mx-auto lg:mx-0">
            Se você já tem acesso aprovado, enviaremos uma nova senha temporária com validade de 24 horas para o seu e-mail.
          </p>

          <div className="flex justify-center lg:justify-start gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 border border-[#2E6F73]/15 text-xs font-bold text-[#2E6F73]">
              <Mail size={14} /> Envio por E-mail
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 border border-[#2E6F73]/15 text-xs font-bold text-[#2E6F73]">
              <ShieldCheck size={14} /> Acesso Protegido
            </span>
          </div>
        </div>

        <main className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl border border-[#2E6F73]/20 shadow-[0_24px_60px_rgba(46,111,115,0.12)] overflow-hidden">
            <div className="bg-[#86C7C6] px-6 py-5 flex items-center gap-3 border-b border-[#122D34]/10">
              <div className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center">
                <Image
                  src="/logo-clube-leitoras-completa.png"
                  alt="Clube das Leitoras"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-[#122D34] leading-tight">
                  Recuperar acesso
                </h2>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#122D34]/75">
                  Gere nova senha temporária
                </p>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-6">
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    Seu e-mail cadastrado
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3.5 px-4 outline-none text-sm text-[#122D34] focus:border-[#2E6F73] focus:bg-white transition-all"
                    placeholder="exemplo@clube.com"
                    required
                    disabled={loading}
                  />
                </div>

                {error && (
                  <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 text-xs font-bold text-rose-700 text-center">
                    {error}
                  </div>
                )}
                {message && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-xs font-bold text-emerald-700 text-center">
                    {message}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full h-13 text-[11px] font-bold uppercase tracking-[0.22em] transition-all bg-[#122D34] hover:bg-[#2E6F73] text-white disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <span className="flex items-center justify-center gap-2.5">
                      Enviar nova senha <ArrowRight size={14} />
                    </span>
                  )}
                </Button>
              </form>

              <div className="pt-4 border-t border-[#122D34]/10 flex items-center justify-between text-xs font-bold">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-[#2E6F73] hover:text-[#122D34] transition-colors"
                >
                  <ArrowLeft size={13} /> Voltar ao login
                </Link>
                <Link
                  href="/cadastro"
                  className="text-[#122D34] hover:text-[#2E6F73] transition-colors"
                >
                  Solicitar Cadastro
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
