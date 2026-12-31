"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import {
  MapPin, Clock, Camera,
  DollarSign, Phone, ExternalLink, CheckCircle2, XCircle, Users,
  ArrowLeft, Calendar, ArrowRight,
} from "lucide-react";
import { toast } from 'sonner';
import { AquaHeader } from '@/components/AquaHeader';

const ocreDestaque = "var(--page-color)";

const fotosClubeDoLivro = [
  "/Clube das Leitoras/10.JPG",
  "/Clube das Leitoras/12.jpg",
  "/Clube das Leitoras/13.jpeg",
  "/Clube das Leitoras/14.jpeg",
  "/Clube das Leitoras/15.jpeg",
  "/Clube das Leitoras/16.jpeg",
  "/Clube das Leitoras/17.jpeg",
  "/Clube das Leitoras/18.jpeg",
  "/Clube das Leitoras/19.jpeg",
  "/Clube das Leitoras/1.jpeg",
  "/Clube das Leitoras/20.jpeg",
  "/Clube das Leitoras/21.jpeg",
  "/Clube das Leitoras/22.jpeg",
  "/Clube das Leitoras/23.jpg",
  "/Clube das Leitoras/2.jpeg",
  "/Clube das Leitoras/3.jpg",
  "/Clube das Leitoras/4.jpeg",
  "/Clube das Leitoras/5.jpeg",
  "/Clube das Leitoras/6.jpeg",
  "/Clube das Leitoras/7.jpg",
  "/Clube das Leitoras/8.jpg",
  "/Clube das Leitoras/20260222_103046.jpg",
  "/Clube das Leitoras/20260222_103050.jpg",
  "/Clube das Leitoras/05cc4bfe-a161-4e28-8ab0-d8c237e3c352.jpg",
  "/Clube das Leitoras/16556b6a-79c0-4f6b-aad7-51060b8bea3b.jpg",
  "/Clube das Leitoras/23bcdf68-eecc-451c-9b3f-f915ac64758f.jpg",
  "/Clube das Leitoras/25e39576-54b3-4511-90fb-b35429a7268f.jpg",
  "/Clube das Leitoras/3e440074-a493-45b8-82af-315254a52778.jpg",
  "/Clube das Leitoras/47011e31-a35a-4d75-b581-a6fcd0a29a58.jpg",
  "/Clube das Leitoras/54263aa5-18ea-4e3c-ae4c-92beb3d3a917.jpg",
  "/Clube das Leitoras/8db3fd79-26e0-40d1-a5d2-af5b9d4c1653.jpg",
  "/Clube das Leitoras/96764b63-fa3a-4b3a-81d2-c4193d5f56ac.jpg",
  "/Clube das Leitoras/a19ae900-4873-412f-ab48-49a9ff536cd6.jpg",
  "/Clube das Leitoras/IMG_4233.JPG",
  "/Clube das Leitoras/IMG_4394.JPG",
  "/Clube das Leitoras/IMG_4427.PNG",
  "/Clube das Leitoras/IMG_4428.PNG",
  "/Clube das Leitoras/IMG_4429.PNG",
  "/Clube das Leitoras/IMG_4430.PNG",
  "/Clube das Leitoras/IMG_4431.PNG",
  "/Clube das Leitoras/IMG_4432.PNG",
  "/Clube das Leitoras/IMG_4433.PNG",
  "/Clube das Leitoras/IMG_4434.PNG",
  "/Clube das Leitoras/IMG_4435.PNG",
  "/Clube das Leitoras/IMG_4436.PNG",
  "/Clube das Leitoras/IMG_4437.PNG",
  "/Clube das Leitoras/IMG_7284.jpg",
  "/Clube das Leitoras/IMG_7306.jpg",
  "/Clube das Leitoras/IMG_7360.JPG",
  "/Clube das Leitoras/IMG_7361.JPG",
  "/Clube das Leitoras/WhatsApp Image 2026-03-29 at 09.49.54.jpeg",
  "/Clube das Leitoras/WhatsApp Image 2026-03-29 at 09.50.02.jpeg",
  "/Clube das Leitoras/WhatsApp Image 2026-03-29 at 16.04.40.jpeg",
  "/Clube das Leitoras/WhatsApp Image 2026-03-29 at 16.39.40.jpeg",
  "/Clube das Leitoras/WhatsApp Image 2026-03-29 at 20.15.15.jpeg",
  "/Clube das Leitoras/WhatsApp Image 2026-03-30 at 19.32.53.jpeg",
];

interface Evento {
  id: string;
  titulo: string;
  dataFormatada: string;
  horario: string;
  local: string;
  descricao: string;
  imagemPadrao: string;
  valor: string | null;
  telefone: string | null;
  linkInscricao: string | null;
  totalVou: number;
  totalNaoVou: number;
}

function getUserEmail(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/clube-user-email=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function EventosPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [fotosGaleria, setFotosGaleria] = useState<string[]>([]);
  const [fotosComentarios, setFotosComentarios] = useState<{ id: string; url: string; autora: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const limit = 10;
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<Evento | null>(null);
  const [rsvp, setRsvp] = useState<Record<string, 'vou' | 'nao_vou' | null>>({});
  const [rsvpLoading, setRsvpLoading] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let ativa = true;
    async function carregarFotos() {
      try {
        const response = await fetch('/api/eventos/galeria', { cache: 'no-store' });
        if (!response.ok) throw new Error('Não foi possível carregar as fotos dos comentários.');
        const data = await response.json();
        if (!Array.isArray(data.fotos)) throw new Error('Resposta inválida da galeria.');
        if (ativa) setFotosComentarios(data.fotos);
      } catch (error) {
        console.error('[eventos] Erro ao carregar fotos:', error);
        if (ativa) toast.error('Não foi possível carregar as fotos dos comentários.');
      }
    }
    void carregarFotos();
    return () => { ativa = false; };
  }, []);

  useEffect(() => {
    const email = getUserEmail();
    setUserEmail(email);

    async function carregarDados() {
      setLoading(true);
      try {
        const res = await fetch(`/api/eventos?page=${page}&limit=${limit}`);
        if (!res.ok) throw new Error('Não foi possível carregar os encontros.');
        const data = await res.json();
        if (Array.isArray(data?.data)) {
          const mapped = data.data.map((e: any) => ({
            id: e.id,
            titulo: e.title || '',
            dataFormatada: e.date
              ? new Date(e.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', timeZone: 'UTC' })
              : '',
            horario: e.horaInicio || '',
            local: e.location || '',
            descricao: e.description || '',
            imagemPadrao: e.imageUrl || '',
            valor: e.valor ?? null,
            telefone: e.telefone ?? null,
            linkInscricao: e.linkInscricao ?? null,
            totalVou: e.totalVou ?? 0,
            totalNaoVou: e.totalNaoVou ?? 0,
          }));
          setEventos(mapped);
          setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });

          if (email && mapped.length > 0) {
            const respostas: Record<string, 'vou' | 'nao_vou' | null> = {};
            await Promise.all(mapped.map(async (ev: Evento) => {
              try {
                const r = await fetch(`/api/eventos/confirmar?eventoId=${encodeURIComponent(ev.id)}`);
                if (!r.ok) throw new Error('Não foi possível consultar a confirmação.');
                const d = await r.json();
                respostas[ev.id] = d.status ?? null;
              } catch (error) {
                console.error('[eventos] Erro ao carregar confirmação:', error);
                toast.error('Não foi possível carregar sua confirmação de presença.');
              }
            }));
            setRsvp(respostas);
          }
        }
      } catch (err) {
        console.error('[eventos] Erro ao carregar encontros:', err);
        toast.error('Não foi possível carregar os encontros.');
      } finally { setLoading(false); }
    }
    carregarDados();

    // fixar imagens desejadas (sem trocar aleatoriamente)
    const preferredFotos = [
      "/Clube das Leitoras/IMG_7360.JPG",
      "/Clube das Leitoras/IMG_7361.JPG",
      "/Clube das Leitoras/10.JPG",
      "/Clube das Leitoras/12.jpg",
    ];
    setFotosGaleria(preferredFotos);
    return () => undefined;
  }, [page]);

  const handleRsvp = useCallback(async (eventoId: string, status: 'vou' | 'nao_vou') => {
    if (!userEmail) return;
    const anterior = rsvp[eventoId];
    const novoStatus = anterior === status ? null : status;
    setRsvpLoading(p => ({ ...p, [eventoId]: true }));
    setRsvp(p => ({ ...p, [eventoId]: novoStatus }));
    setEventos(prev => prev.map(ev => {
      if (ev.id !== eventoId) return ev;
      let vou = ev.totalVou;
      let nao = ev.totalNaoVou;
      if (anterior === 'vou') vou--;
      if (anterior === 'nao_vou') nao--;
      if (novoStatus === 'vou') vou++;
      if (novoStatus === 'nao_vou') nao++;
      const updated = { ...ev, totalVou: Math.max(0, vou), totalNaoVou: Math.max(0, nao) };
      if (ativo?.id === eventoId) setAtivo(updated);
      return updated;
    }));
    try {
      const res = novoStatus === null
        ? await fetch(`/api/eventos/confirmar?eventoId=${encodeURIComponent(eventoId)}`, { method: 'DELETE' })
        : await fetch('/api/eventos/confirmar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ eventoId, status: novoStatus }),
          });
      if (!res.ok) {
        throw new Error('Falha ao salvar presença');
      }
      toast.success(
        novoStatus === 'vou'
          ? 'Presença confirmada!'
          : novoStatus === 'nao_vou'
            ? 'Resposta registrada.'
            : 'Confirmação removida.'
      );
      window.dispatchEvent(new Event('missoes:atualizadas'));
    } catch {
      // Reverte estado otimista em caso de erro
      setRsvp(p => ({ ...p, [eventoId]: anterior }));
      setEventos(prev => prev.map(ev => {
        if (ev.id !== eventoId) return ev;
        let vou = ev.totalVou;
        let nao = ev.totalNaoVou;
        if (novoStatus === 'vou') vou--;
        if (novoStatus === 'nao_vou') nao--;
        if (anterior === 'vou') vou++;
        if (anterior === 'nao_vou') nao++;
        const reverted = { ...ev, totalVou: Math.max(0, vou), totalNaoVou: Math.max(0, nao) };
        if (ativo?.id === eventoId) setAtivo(reverted);
        return reverted;
      }));
      toast.error('Não foi possível salvar sua confirmação. Tente novamente.');
    }
    finally { setRsvpLoading(p => ({ ...p, [eventoId]: false })); }
  }, [userEmail, rsvp, ativo]);

  const abrirDetalhe = (ev: Evento) => setAtivo(ev);
  const fecharDetalhe = () => setAtivo(null);

  /* ─── VISTA DETALHE — AQUA SPLASH ─── */
  if (ativo) {
    return (
      <div className="min-h-screen pb-24 pt-6 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
        <div className="w-full px-5 md:px-10 lg:px-14 pb-6">
          <button
            onClick={fecharDetalhe}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2E6F73]/20 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
          >
            <ArrowLeft size={13} /> Voltar aos eventos
          </button>
        </div>

        <main className="w-full px-5 md:px-10 lg:px-14">
          <div className="grid lg:grid-cols-12 gap-8 items-start">

            {/* Sidebar esquerda — lista */}
            <aside className="lg:col-span-3 bg-white rounded-3xl border border-[#2E6F73]/15 p-5 space-y-2 shadow-sm lg:sticky lg:top-24">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] border-b border-[#122D34]/10 pb-2.5 mb-2">
                Próximos Encontros
              </p>
              <div className="space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
                {eventos.map(ev => {
                  const isAtivo = ativo.id === ev.id;
                  return (
                    <button
                      key={ev.id}
                      onClick={() => setAtivo(ev)}
                      className={`w-full text-left transition-all px-3.5 py-2.5 rounded-xl border ${
                        isAtivo
                          ? 'bg-[#86C7C6]/45 border-[#2E6F73]/25'
                          : 'hover:bg-[#F2FAF9] border-transparent'
                      }`}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#2E6F73] block mb-0.5">
                        {ev.dataFormatada}
                      </span>
                      <span className="text-sm font-extrabold block leading-snug text-[#122D34]">
                        {ev.titulo}
                      </span>
                      {ev.horario && (
                        <span className="text-[10px] text-[#122D34]/60 flex items-center gap-1 mt-0.5">
                          <Clock size={10} /> {ev.horario}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Centro — detalhe */}
            <article className="lg:col-span-6 bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-10 shadow-sm space-y-8 animate-in fade-in duration-500">
              <div className="space-y-3 border-b border-[#122D34]/10 pb-6">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] px-3.5 py-1 rounded-full bg-[#86C7C6] text-[#122D34]">
                    Encontro
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] px-3.5 py-1 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/15 text-[#2E6F73]">
                    {ativo.dataFormatada}
                  </span>
                </div>
                <h2 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#122D34] tracking-tight leading-tight">
                  {ativo.titulo}
                </h2>
              </div>

              <div className="p-3.5 bg-[#E2F3F1] rounded-3xl max-w-lg">
                <div className="rounded-2xl overflow-hidden bg-white">
                  {ativo.imagemPadrao ? (
                    <Image
                      src={ativo.imagemPadrao}
                      alt={ativo.titulo}
                      width={0}
                      height={0}
                      sizes="100vw"
                      style={{ width: '100%', height: 'auto' }}
                    />
                  ) : (
                    <div className="w-full aspect-video flex flex-col items-center justify-center bg-[#F2FAF9] gap-3">
                      <Camera size={32} className="text-[#2E6F73]/30" />
                      <span className="text-[10px] uppercase font-bold tracking-widest text-[#2E6F73]/50">Foto em breve</span>
                    </div>
                  )}
                </div>
              </div>

              {ativo.descricao && (
                <div className="rounded-2xl bg-[#F7F1E6]/85 border border-[#2E6F73]/15 p-5 md:p-6">
                  <p className="text-sm md:text-base leading-relaxed text-[#122D34]/90">
                    {ativo.descricao}
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-[#122D34]/10 space-y-3">
                {userEmail ? (
                  <>
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">Confirmar presença</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => handleRsvp(ativo.id, 'vou')}
                        disabled={rsvpLoading[ativo.id]}
                        className={`flex items-center gap-2 px-6 py-3 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] border transition-all ${
                          rsvp[ativo.id] === 'vou'
                            ? 'bg-[#2E6F73] border-[#2E6F73] text-white'
                            : 'bg-[#F2FAF9] border-[#2E6F73]/20 text-[#122D34] hover:bg-[#D5EFED]'
                        }`}
                      >
                        <CheckCircle2 size={14} /> Vou!
                      </button>
                      <button
                        onClick={() => handleRsvp(ativo.id, 'nao_vou')}
                        disabled={rsvpLoading[ativo.id]}
                        className={`flex items-center gap-2 px-7 py-3 rounded-full text-[10px] font-bold uppercase tracking-widest border transition-all ${
                          rsvp[ativo.id] === 'nao_vou' ? 'border-rose-400 bg-rose-50 text-rose-400' : 'border-current opacity-30 hover:opacity-60 text-black'
                        }`}
                      >
                        <XCircle size={14} /> Não vou
                      </button>
                    </div>
                    {rsvp[ativo.id] && (
                      <p className="text-[9px] italic opacity-30">
                        {rsvp[ativo.id] === 'vou' ? 'Sua presença está confirmada ✓' : 'Você sinalizou que não irá'}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-[9px] italic opacity-30 uppercase tracking-widest">
                    Faça login para confirmar presença
                  </p>
                )}
                <div className="flex items-center gap-3 text-[9px] text-black/30 font-bold uppercase tracking-widest pt-2">
                  <Users size={11} />
                  {ativo.totalVou} confirmada{ativo.totalVou !== 1 ? 's' : ''}
                  {ativo.totalNaoVou > 0 && (
                    <span>· {ativo.totalNaoVou} não {ativo.totalNaoVou === 1 ? 'vai' : 'vão'}</span>
                  )}
                </div>
              </div>
            </article>

            {/* Sidebar direita — logística */}
            <aside className="lg:col-span-3 space-y-8">
              <section className="bg-white p-8 border border-black/5 shadow-sm rounded-2xl">
                <h4 className="text-[9px] font-bold uppercase tracking-widest mb-6 opacity-30 text-black">
                  Detalhes do Evento
                </h4>
                <div className="space-y-6 text-sm italic opacity-60 text-black">
                  {ativo.local && (
                    <div className="flex items-start gap-4">
                      <MapPin size={16} style={{ color: ocreDestaque }} className="opacity-70 mt-0.5 shrink-0" />
                      <span>{ativo.local}</span>
                    </div>
                  )}
                  {ativo.horario && (
                    <div className="flex items-center gap-4">
                      <Clock size={16} style={{ color: ocreDestaque }} className="opacity-70 shrink-0" />
                      <span>{ativo.horario}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-4">
                    <DollarSign size={16} style={{ color: ocreDestaque }} className="opacity-70 shrink-0" />
                    <span>{ativo.valor || 'Entrada gratuita'}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <Calendar size={16} style={{ color: ocreDestaque }} className="opacity-70 shrink-0" />
                    <span>{ativo.dataFormatada}</span>
                  </div>
                </div>
              </section>

              {(ativo.linkInscricao || ativo.telefone) && (
                <section className="space-y-3">
                  {ativo.linkInscricao && (
                    <a
                      href={ativo.linkInscricao}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl text-white text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-80"
                      style={{ backgroundColor: ocreDestaque }}
                    >
                      <ExternalLink size={13} /> Fazer Inscrição
                    </a>
                  )}
                  {ativo.telefone && (
                    <a
                      href={`https://wa.me/55${ativo.telefone.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl text-[10px] font-bold uppercase tracking-widest border transition-opacity hover:opacity-70"
                      style={{ borderColor: ocreDestaque, color: ocreDestaque }}
                    >
                      <Phone size={13} /> WhatsApp
                    </a>
                  )}
                </section>
              )}
            </aside>

          </div>
        </main>
      </div>
    );
  }

  /* ─── VISTA LISTA — AGENDA EDITORIAL COM DESTAQUE + INGRESSOS ─── */
  const destaque = page === 1 && eventos.length > 0 ? eventos[0] : null;
  const demaisEventos = destaque ? eventos.slice(1) : eventos;

  return (
    <div className="min-h-screen pb-20 pt-2 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
      <AquaHeader
        eyebrow="PAUSAS NECESSÁRIAS & ENCONTROS"
        badge={`Agenda do Clube · ${new Date().getFullYear()}`}
        title="Afeto &"
        highlight="Experiências"
        description="Momentos desenhados para pausar o mundo, silenciar o ruído externo e mergulhar profundamente em novas histórias."
        meta={`${eventos.length} ${eventos.length === 1 ? 'encontro programado' : 'encontros programados'}`}
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        {loading ? (
          <div className="py-20 text-center text-sm font-medium opacity-55">Buscando encontros...</div>
        ) : eventos.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center text-sm text-[#122D34]/60">
            Nenhum evento agendado por enquanto.
          </div>
        ) : (
          <>
            {/* EVENTO EM DESTAQUE (PRÓXIMO ENCONTRO) */}
            {destaque && (
              <section className="rounded-[2rem] bg-white border border-[#2E6F73]/20 overflow-hidden shadow-[0_18px_50px_rgba(46,111,115,0.09)]">
                <div className="bg-[#86C7C6] px-6 md:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#122D34]/10">
                  <span className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#122D34]">
                    <Calendar size={13} /> Próximo Encontro em Destaque
                  </span>
                  <span className="px-3.5 py-1 rounded-full bg-white text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                    {destaque.dataFormatada} {destaque.horario ? `· ${destaque.horario}` : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 md:p-10 items-center">
                  <div
                    onClick={() => abrirDetalhe(destaque)}
                    className="lg:col-span-5 cursor-pointer p-3 bg-[#E2F3F1] rounded-3xl"
                  >
                    <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-white">
                      <Image
                        src={destaque.imagemPadrao || fotosClubeDoLivro[0]}
                        alt={destaque.titulo}
                        fill
                        className="object-cover hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <h2
                      onClick={() => abrirDetalhe(destaque)}
                      className="text-3xl md:text-4xl font-extrabold text-[#122D34] tracking-tight leading-tight cursor-pointer hover:text-[#2E6F73] transition-colors"
                    >
                      {destaque.titulo}
                    </h2>

                    {destaque.descricao && (
                      <p className="text-sm md:text-base leading-relaxed text-[#122D34]/80 line-clamp-3">
                        {destaque.descricao}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2.5">
                      {destaque.local && (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F2FAF9] text-xs font-bold text-[#2E6F73]">
                          <MapPin size={13} /> {destaque.local}
                        </span>
                      )}
                      {destaque.valor && (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F1E6] text-xs font-bold text-[#122D34]">
                          <DollarSign size={13} /> {destaque.valor}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D5EFED] text-xs font-bold text-[#2E6F73]">
                        <Users size={13} /> {destaque.totalVou} {destaque.totalVou === 1 ? 'confirmada' : 'confirmadas'}
                      </span>
                    </div>

                    <div className="pt-3 border-t border-[#122D34]/10 flex flex-wrap items-center gap-3">
                      {userEmail ? (
                        <>
                          <button
                            onClick={() => handleRsvp(destaque.id, 'vou')}
                            disabled={rsvpLoading[destaque.id]}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] border transition-all ${
                              rsvp[destaque.id] === 'vou'
                                ? 'bg-[#2E6F73] border-[#2E6F73] text-white'
                                : 'bg-[#F2FAF9] border-[#2E6F73]/25 text-[#122D34] hover:bg-[#D5EFED]'
                            }`}
                          >
                            <CheckCircle2 size={14} /> Vou!
                          </button>
                          <button
                            onClick={() => handleRsvp(destaque.id, 'nao_vou')}
                            disabled={rsvpLoading[destaque.id]}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] border transition-all ${
                              rsvp[destaque.id] === 'nao_vou'
                                ? 'border-rose-400 bg-rose-50 text-rose-600'
                                : 'bg-white border-[#122D34]/15 text-[#122D34]/65 hover:border-rose-300'
                            }`}
                          >
                            <XCircle size={14} /> Não vou
                          </button>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#122D34]/55">
                          Entre para confirmar presença
                        </span>
                      )}

                      <button
                        onClick={() => abrirDetalhe(destaque)}
                        className="ml-auto inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                      >
                        Ver detalhes <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* AGENDA DE ENCONTROS EM CARDS HORIZONTAIS (ESTILO INGRESSO) */}
            {demaisEventos.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-3">
                  <h2 className="text-xl md:text-2xl font-extrabold text-[#122D34]">
                    Outros Encontros na Agenda
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    {demaisEventos.length} {demaisEventos.length === 1 ? 'evento' : 'eventos'}
                  </span>
                </div>

                <div className="space-y-4">
                  {demaisEventos.map((evento) => (
                    <article
                      key={evento.id}
                      className="group bg-white rounded-3xl border border-[#2E6F73]/15 overflow-hidden shadow-xs hover:shadow-[0_12px_32px_rgba(46,111,115,0.09)] transition-all grid grid-cols-1 md:grid-cols-[200px_220px_1fr]"
                    >
                      {/* Bloco Data estilo Bilhete */}
                      <div className="bg-[#E2F3F1] p-5 flex flex-col justify-center items-start md:items-center md:text-center border-b md:border-b-0 md:border-r border-dashed border-[#2E6F73]/30 gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                          Data
                        </span>
                        <p className="text-lg font-extrabold text-[#122D34] leading-tight">
                          {evento.dataFormatada}
                        </p>
                        {evento.horario && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2E6F73]">
                            <Clock size={12} /> {evento.horario}
                          </span>
                        )}
                      </div>

                      {/* Foto */}
                      <div
                        onClick={() => abrirDetalhe(evento)}
                        className="cursor-pointer relative min-h-44 bg-[#F2FAF9] overflow-hidden"
                      >
                        <Image
                          src={evento.imagemPadrao || fotosClubeDoLivro[0]}
                          alt={evento.titulo}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      {/* Conteúdo + RSVP */}
                      <div className="p-5 md:p-6 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <h3
                            onClick={() => abrirDetalhe(evento)}
                            className="text-xl font-extrabold text-[#122D34] leading-snug cursor-pointer hover:text-[#2E6F73] transition-colors"
                          >
                            {evento.titulo}
                          </h3>
                          {evento.descricao && (
                            <p className="text-sm text-[#122D34]/75 line-clamp-2">
                              {evento.descricao}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 pt-1">
                            {evento.local && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2FAF9] text-[10px] font-bold text-[#2E6F73]">
                                <MapPin size={11} /> {evento.local}
                              </span>
                            )}
                            {evento.valor && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F1E6] text-[10px] font-bold text-[#122D34]">
                                <DollarSign size={11} /> {evento.valor}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D5EFED]/70 text-[10px] font-bold text-[#2E6F73]">
                              <Users size={11} /> {evento.totalVou} {evento.totalVou === 1 ? 'confirmada' : 'confirmadas'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#122D34]/10 flex flex-wrap items-center gap-2">
                          {userEmail ? (
                            <>
                              <button
                                onClick={() => handleRsvp(evento.id, 'vou')}
                                disabled={rsvpLoading[evento.id]}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-[0.18em] border transition-all ${
                                  rsvp[evento.id] === 'vou'
                                    ? 'bg-[#2E6F73] border-[#2E6F73] text-white'
                                    : 'bg-[#F2FAF9] border-[#2E6F73]/20 text-[#122D34] hover:bg-[#D5EFED]'
                                }`}
                              >
                                <CheckCircle2 size={13} /> Vou!
                              </button>
                              <button
                                onClick={() => handleRsvp(evento.id, 'nao_vou')}
                                disabled={rsvpLoading[evento.id]}
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-[0.18em] border transition-all ${
                                  rsvp[evento.id] === 'nao_vou'
                                    ? 'border-rose-400 bg-rose-50 text-rose-600'
                                    : 'bg-white border-[#122D34]/15 text-[#122D34]/65 hover:border-rose-300'
                                }`}
                              >
                                <XCircle size={13} /> Não vou
                              </button>
                            </>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#122D34]/50">
                              Entre para confirmar presença
                            </span>
                          )}

                          <button
                            onClick={() => abrirDetalhe(evento)}
                            className="ml-auto text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:underline"
                          >
                            Ver detalhes →
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {!loading && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-6">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-6 py-2 rounded-lg font-bold uppercase text-[10px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: page === 1 ? '#ddd' : ocreDestaque, color: 'white' }}
            >
              ← Anterior
            </button>
            <span className="text-sm text-slate-500 italic">Página {page} de {pagination.pages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!pagination.hasMore}
              className="px-6 py-2 rounded-lg font-bold uppercase text-[10px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: !pagination.hasMore ? '#ddd' : ocreDestaque, color: 'white' }}
            >
              Próxima →
            </button>
          </div>
        )}

        <section className="bg-white/50 border border-black/5 p-12 md:p-20 space-y-16 rounded-3xl text-center">
          <div className="space-y-4">
            <Camera className="w-5 h-5 mx-auto opacity-20" style={{ color: ocreDestaque }} />
            <h2 className="text-5xl text-[#2C3E50] tracking-tight">
              Nossas <span className="italic font-light" style={{ color: ocreDestaque }}>Memórias</span>
            </h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {fotosGaleria.map((url) => (
              <div key={url} className="bg-white p-2 pb-8 shadow-sm rotate-1 hover:rotate-0 transition-all border border-black/5">
                <div className="aspect-square overflow-hidden relative transition-all duration-700">
                  <Image src={url} alt="Memória" fill className="object-cover" />
                </div>
              </div>
            ))}
            {fotosComentarios.map((foto) => (
              <div key={foto.id} className="bg-white p-2 pb-8 shadow-sm rotate-1 hover:rotate-0 transition-all border border-black/5">
                <div className="aspect-square overflow-hidden relative transition-all duration-700">
                  <Image src={foto.url} alt={`Foto compartilhada por ${foto.autora}`} fill className="object-cover" />
                </div>
              </div>
            ))}
          </div>
        </section>

      </main>
    </div>
  );
}
