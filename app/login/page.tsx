"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Sparkles, Loader2, BookOpen, PenTool, Music, ArrowRight, UserPlus, KeyRound, ArrowLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LoginCafeFuncional() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [manterConectada, setManterConectada] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    if (!aceitouTermos) {
      setErro('Por favor, aceite florescer conosco para entrar.');
      return;
    }
    setCarregando(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: senha,
          consentimento: aceitouTermos,
          consentimentoVersao: '1.0',
          consentimentoFinalidade: 'Acesso e uso de serviços do Clube das Leitoras',
          manterConectada: window.matchMedia('(max-width: 1023px)').matches ? manterConectada : undefined,
        }),
      });
      const data = await res.json();
      if (res.status === 403 && data?.maintenance) {
        window.location.href = '/';
        return;
      }
      if (!res.ok) throw new Error(data?.error || 'Credenciais incorretas.');

      const role = data?.user?.role;
      if (data?.user?.mustChangePassword) window.location.href = '/nova-senha';
      else if (role === 'admin' || role === 'colaboradora') window.location.href = '/admin';
      else window.location.href = '/livros-do-mes';
    } catch (err: any) {
      setErro(err.message ?? 'Credenciais incorretas.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2FAF9] text-[#122D34] flex items-center justify-center p-4 md:p-10 relative overflow-hidden">
      {/* Ondas e formas suaves Aqua Splash */}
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

      <div className="max-w-6xl w-full mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
        {/* LADO ESQUERDO: APRESENTAÇÃO EDITORIAL */}
        <div className="lg:col-span-6 space-y-8 text-center lg:text-left p-2 md:p-6">
          <div className="inline-flex items-center gap-3 rounded-full bg-white px-4 py-1.5 border border-[#2E6F73]/15 shadow-xs">
            <span className="h-2.5 w-2.5 rounded-full bg-[#86C7C6]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#2E6F73]">
              Brasília · DF · Clube das Leitoras
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[#122D34]">
            Pausa para
            <span className="block text-[#2E6F73] mt-1">o Amanhã</span>
          </h1>

          <p className="text-lg md:text-xl font-medium text-[#122D34]/80 leading-relaxed max-w-md mx-auto lg:mx-0">
            &ldquo;Um lugar onde o café não esfria e as histórias nunca terminam.&rdquo;
          </p>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto lg:mx-0">
            {[
              { icon: BookOpen, label: 'Leituras' },
              { icon: Music, label: 'Encontros' },
              { icon: PenTool, label: 'Memórias' },
            ].map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-[#2E6F73]/15 p-4 flex flex-col items-center gap-2 shadow-xs"
              >
                <span className="w-9 h-9 rounded-full bg-[#D5EFED] text-[#2E6F73] flex items-center justify-center">
                  <item.icon size={17} />
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#122D34]">
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-center lg:justify-start">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:text-[#122D34] transition-colors"
            >
              <ArrowLeft size={14} /> Voltar ao início
            </Link>
          </div>
        </div>

        {/* LADO DIREITO: CARD DE LOGIN AQUA SPLASH */}
        <main className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl border border-[#2E6F73]/20 shadow-[0_24px_60px_rgba(46,111,115,0.12)] overflow-hidden">
            {/* Faixa superior Aqua Splash */}
            <div className="bg-[#86C7C6] px-6 py-5 flex items-center justify-between border-b border-[#122D34]/10">
              <div className="flex items-center gap-3">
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
                    Seja bem-vinda
                  </h2>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#122D34]/75">
                    A próxima página espera
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    Seu e-mail de leitora
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3.5 px-4 outline-none text-sm text-[#122D34] focus:border-[#2E6F73] focus:bg-white transition-all"
                    placeholder="exemplo@clube.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    Sua senha
                  </label>
                  <input
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required
                    className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3.5 px-4 outline-none text-sm text-[#122D34] focus:border-[#2E6F73] focus:bg-white transition-all"
                    placeholder="••••••••"
                  />
                </div>

                {erro && (
                  <p className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700 text-center">
                    {erro}
                  </p>
                )}

                <label className="flex items-start gap-3 py-1 lg:hidden">
                  <input
                    type="checkbox"
                    checked={manterConectada}
                    onChange={(e) => setManterConectada(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2E6F73]"
                  />
                  <span className="text-xs font-medium text-[#122D34]/80">
                    Manter conectada neste celular por até 7 dias. Em aparelhos compartilhados, desmarque e saia da conta ao terminar.
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => setAceitouTermos(!aceitouTermos)}
                  className="flex items-center gap-3 cursor-pointer w-full text-left py-1"
                >
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center transition-all shrink-0 ${
                      aceitouTermos
                        ? 'bg-[#2E6F73] border-[#2E6F73] text-white'
                        : 'border-[#2E6F73]/35 bg-[#F2FAF9]'
                    }`}
                  >
                    {aceitouTermos && <Sparkles className="w-3 h-3" />}
                  </div>
                  <span className="text-xs font-medium text-[#122D34]/80 select-none">
                    Aceito florescer nesta roda e concordo com o acesso ao clube
                  </span>
                </button>

                <Button
                  type="submit"
                  disabled={carregando}
                  className="w-full rounded-full h-13 text-[11px] font-bold uppercase tracking-[0.22em] transition-all bg-[#122D34] hover:bg-[#2E6F73] text-white disabled:opacity-50"
                >
                  {carregando ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <span className="flex items-center justify-center gap-2.5">
                      Entrar no Clube <ArrowRight size={15} />
                    </span>
                  )}
                </Button>
              </form>

              {/* Links claros para Esqueci minha senha e Cadastro */}
              <div className="pt-5 border-t border-[#122D34]/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  href="/recuperar-senha"
                  className="flex items-center justify-center gap-2 rounded-full bg-[#F2FAF9] hover:bg-[#D5EFED] border border-[#2E6F73]/20 py-2.5 px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#2E6F73] transition-colors"
                >
                  <KeyRound size={13} /> Esqueci minha senha
                </Link>
                <Link
                  href="/cadastro"
                  className="flex items-center justify-center gap-2 rounded-full bg-[#D5EFED]/70 hover:bg-[#86C7C6] border border-[#2E6F73]/25 py-2.5 px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#122D34] transition-colors"
                >
                  <UserPlus size={13} /> Solicitar Cadastro
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
