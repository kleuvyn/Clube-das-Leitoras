"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Loader2, Mail, User, CalendarDays,
  CheckCircle2, ArrowLeft, Sparkles, Phone, BookOpen, CreditCard, Award
} from 'lucide-react';
import { toast } from 'sonner';

export default function CadastroLeitoraPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthdate, setBirthdate] = useState('');
  const [manualBirthdate, setManualBirthdate] = useState(false);
  const [tempoClube, setTempoClube] = useState('Desde a primeira roda 2/2025');
  const [enderecoCompleto, setEnderecoCompleto] = useState('');
  const [cartaMimo, setCartaMimo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [registrationError, setRegistrationError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistrationError('');
    if (!email || !name || !phone || !birthdate) {
      toast.error('Por favor preencha todos os campos obrigatórios.');
      return;
    }

    if (manualBirthdate) {
      const regex = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[012])\/([0-9]{4})$/;
      if (!regex.test(birthdate)) {
        toast.error('Data de nascimento inválida. Use o formato DD/MM/AAAA.');
        setSubmitting(false);
        return;
      }
    }
    setSubmitting(true);

    try {
      const res = await fetch('/api/cadastro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, phone, birthdate, tempoClube, enderecoCompleto, cartaMimo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao cadastrar.');

      if (data?.emailStatus?.user === false) {
        toast.error('Cadastro recebido, mas falha ao enviar e-mail de confirmação. Verifique seu e-mail e tente novamente.');
      } else {
        toast.success('Inscrição enviada com carinho! Verifique seu e-mail para confirmação.');
      }

      if (data?.emailStatus?.hasKey === false) {
        toast.error('A API de e-mail não está configurada. Contate a equipe técnica.');
      }

      setSubmitted(true);
      setTimeout(() => router.push('/login'), 2500);
    } catch (err: any) {
      setRegistrationError(err.message ?? 'Não foi possível enviar o cadastro.');
      toast.error(err.message ?? 'Não foi possível enviar o cadastro.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2FAF9] text-[#122D34] relative overflow-hidden">
      {/* Ondas Aqua Splash no fundo */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-60"
        viewBox="0 0 1440 1200"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,180 C280,60 560,280 860,150 C1120,40 1300,200 1440,120 L1440,0 L0,0 Z"
          fill="#D5EFED"
        />
        <path
          d="M0,980 C300,860 620,1080 960,950 C1200,860 1340,1000 1440,940 L1440,1200 L0,1200 Z"
          fill="#E2F3F1"
        />
      </svg>

      {/* Faixa superior editorial */}
      <header className="w-full px-5 md:px-10 lg:px-14 pt-6 pb-12 bg-[#86C7C6] relative z-10 overflow-hidden">
        <div className="pointer-events-none absolute -top-10 right-10 w-40 h-40 rounded-full bg-[#D5EFED]/70" />
        <svg
          className="pointer-events-none absolute bottom-0 left-0 w-full h-8 md:h-10"
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0,26 C240,62 480,0 720,30 C960,60 1200,4 1440,34 L1440,60 L0,60 Z" fill="#F2FAF9" />
        </svg>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-xs">
              <Image
                src="/logo-clube-leitoras-completa.png"
                alt="Clube das Leitoras"
                width={38}
                height={38}
                className="object-contain"
              />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#122D34]/75 block">
                Brasília · DF · Cadastro de Leitora
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-[-0.03em] text-[#122D34]">
                Entre para o <span className="text-white">Clube</span>
              </h1>
            </div>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-white/90 hover:bg-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#122D34] transition-colors shadow-xs"
          >
            <ArrowLeft size={13} /> Já tenho conta
          </Link>
        </div>
      </header>

      <main className="w-full px-5 md:px-10 lg:px-14 py-10 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* COLUNA ESQUERDA: BENEFÍCIOS DO CLUBE */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-8">
            <div className="rounded-3xl bg-white border border-[#2E6F73]/15 p-6 space-y-4 shadow-xs">
              <span className="inline-block px-3 py-1 rounded-full bg-[#D5EFED] text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                Sua Jornada Começa Aqui
              </span>
              <h2 className="text-2xl font-extrabold text-[#122D34] leading-tight">
                O que você ganha ao fazer parte
              </h2>
              <p className="text-sm text-[#122D34]/75 leading-relaxed">
                Um espaço feminino em Brasília para compartilhar leituras, participar das rodas e colecionar momentos reais.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12">
                  <span className="w-8 h-8 rounded-full bg-[#86C7C6] text-[#122D34] flex items-center justify-center shrink-0">
                    <BookOpen size={15} />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#122D34]">Votação &amp; Blog do Clube</p>
                    <p className="text-[11px] text-[#122D34]/70">Vote no livro do mês e publique resenhas.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12">
                  <span className="w-8 h-8 rounded-full bg-[#86C7C6] text-[#122D34] flex items-center justify-center shrink-0">
                    <Award size={15} />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#122D34]">Páginas Literárias</p>
                    <p className="text-[11px] text-[#122D34]/70">Ganhe Páginas Literárias ao participar do site.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12">
                  <span className="w-8 h-8 rounded-full bg-[#86C7C6] text-[#122D34] flex items-center justify-center shrink-0">
                    <CreditCard size={15} />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#122D34]">Carteirinha Digital</p>
                    <p className="text-[11px] text-[#122D34]/70">Acesso oficial às rodas na biblioteca.</p>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* COLUNA DIREITA: FORMULÁRIO COMPLETO */}
          <section className="lg:col-span-8 bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-10 shadow-sm">
            <form onSubmit={handleSubmit} className="space-y-8">
              <p className="rounded-2xl bg-[#F2FAF9] p-4 text-sm text-[#122D34]/80">
                Para se cadastrar, seu número de WhatsApp com DDD precisa estar na lista atual do grupo do clube.
              </p>
              {registrationError && (
                <p role="alert" className="rounded-2xl border border-[#C88196]/30 bg-[#C88196]/10 p-4 text-sm text-[#122D34]">
                  {registrationError}
                </p>
              )}
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">
                    01 · Seus Dados
                  </span>
                  <span className="text-[10px] font-bold text-[#122D34]/45">Campos com * são obrigatórios</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                      Nome Completo *
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 text-[#2E6F73]/60" size={16} />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 pl-10 pr-4 focus:border-[#2E6F73] focus:bg-white outline-none text-sm text-[#122D34]"
                        placeholder="Como devemos te chamar?"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                      E-mail para Acesso *
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3.5 text-[#2E6F73]/60" size={16} />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 pl-10 pr-4 focus:border-[#2E6F73] focus:bg-white outline-none text-sm text-[#122D34]"
                        placeholder="exemplo@clube.com"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                      WhatsApp *
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-3.5 text-[#2E6F73]/60" size={16} />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 pl-10 pr-4 focus:border-[#2E6F73] focus:bg-white outline-none text-sm text-[#122D34]"
                        placeholder="(61) 98888-7777"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                        Data de Nascimento *
                      </label>
                      <div className="flex items-center gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setManualBirthdate(false)}
                          className={`px-2.5 py-0.5 rounded-full font-bold ${!manualBirthdate ? 'bg-[#2E6F73] text-white' : 'bg-[#F2FAF9] text-[#122D34]/65'}`}
                        >
                          Calendário
                        </button>
                        <button
                          type="button"
                          onClick={() => setManualBirthdate(true)}
                          className={`px-2.5 py-0.5 rounded-full font-bold ${manualBirthdate ? 'bg-[#2E6F73] text-white' : 'bg-[#F2FAF9] text-[#122D34]/65'}`}
                        >
                          Digitar
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <CalendarDays className="absolute left-3.5 top-3.5 text-[#2E6F73]/60" size={16} />
                      <input
                        type={manualBirthdate ? 'text' : 'date'}
                        inputMode={manualBirthdate ? 'numeric' : undefined}
                        pattern={manualBirthdate ? "^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[012])/([0-9]{4})$" : undefined}
                        placeholder={manualBirthdate ? 'DD/MM/AAAA' : 'Selecione a data'}
                        value={birthdate}
                        onChange={(e) => setBirthdate(e.target.value)}
                        required
                        className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 pl-10 pr-4 focus:border-[#2E6F73] focus:bg-white outline-none text-sm text-[#122D34]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <div className="border-b border-[#122D34]/10 pb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">
                    02 · Sua Jornada no Clube
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                    Há quanto tempo você está no clube?
                  </label>
                  <select
                    value={tempoClube}
                    onChange={(e) => setTempoClube(e.target.value)}
                    className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 px-4 text-sm text-[#122D34] focus:border-[#2E6F73] outline-none cursor-pointer"
                  >
                    <option>1 a 3 meses</option>
                    <option>3 a 6 meses</option>
                    <option>6 meses a 1 ano</option>
                    <option>1 ano ou mais</option>
                    <option>Desde a primeira roda 2/2025</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-[0.18em] font-bold text-[#2E6F73]">
                    Endereço para Mimos (Opcional)
                  </label>
                  <textarea
                    value={enderecoCompleto}
                    onChange={(e) => setEnderecoCompleto(e.target.value)}
                    className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-2xl py-3 px-4 text-sm text-[#122D34] focus:border-[#2E6F73] focus:bg-white outline-none"
                    rows={3}
                    placeholder="Rua, quadra, bairro, CEP, cidade, complemento..."
                  />
                </div>

                <div className="p-5 bg-[#F7F1E6]/85 border border-[#2E6F73]/15 rounded-2xl space-y-3">
                  <div className="flex items-start gap-3">
                    <Sparkles size={16} className="mt-0.5 shrink-0 text-[#2E6F73]" />
                    <div>
                      <p className="text-xs text-[#122D34] font-extrabold uppercase tracking-wider">
                        Seção Carta e Mimo
                      </p>
                      <p className="text-xs text-[#122D34]/75 mt-1 leading-relaxed">
                        Você prestigia o clube e quer receber de surpresa uma carta com um mimo?
                        As cartas são enviadas conforme a participação ou em datas especiais.
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center gap-3 bg-white p-3.5 rounded-xl border border-[#2E6F73]/15 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cartaMimo}
                      onChange={(e) => setCartaMimo(e.target.checked)}
                      id="cartaMimo"
                      className="h-4 w-4 rounded text-[#2E6F73] focus:ring-[#2E6F73] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-[#122D34]">
                      Sim, adoraria receber surpresas do clube!
                    </span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-4">
                <Button
                  type="submit"
                  disabled={submitting || submitted}
                  className="w-full sm:flex-1 h-13 rounded-full text-[11px] font-bold uppercase tracking-[0.22em] transition-all bg-[#122D34] hover:bg-[#2E6F73] text-white"
                >
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2"><Loader2 className="animate-spin" size={16} /> Enviando...</span>
                  ) : submitted ? (
                    <span className="flex items-center justify-center gap-2"><CheckCircle2 size={16} /> Inscrição enviada!</span>
                  ) : (
                    <span className="flex items-center justify-center gap-2"><CheckCircle2 size={16} /> Enviar minha inscrição</span>
                  )}
                </Button>

                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#2E6F73] hover:text-[#122D34] transition-colors shrink-0"
                >
                  <ArrowLeft size={13} /> Ir para login
                </Link>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
