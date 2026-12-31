"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import { Quote, Heart, MapPin, Calendar, PenTool } from "lucide-react";
import DicaComments from '@/components/DicaComments';

const MESES_NUM: Record<string, number> = {
  janeiro: 1, fevereiro: 2, março: 3, abril: 4,
  maio: 5, junho: 6, julho: 7, agosto: 8,
  setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

export interface RodaLiteraria {
  id: string;
  mes: string;
  num: number | null;
  ano: number | null;
  livro: string;
  autora: string;
  foto: string | null;
  sinopse: string;
  tag: string;
  confirmado: boolean;
}

function mesNum(r: RodaLiteraria): number {
  if (r.num) return r.num;
  return MESES_NUM[r.mes?.toLowerCase?.() ?? ''] ?? 0;
}

interface Props {
  livros: RodaLiteraria[];
  ativoInicial: RodaLiteraria | null;
  anoAtual: number;
  mesAtual: number;
}

export default function CalendarioClient({ livros, ativoInicial, anoAtual, mesAtual }: Props) {
  const [ativo, setAtivo] = useState<RodaLiteraria | null>(ativoInicial);
  const [anoTimeline, setAnoTimeline] = useState<number>(anoAtual);
  const [fotosPorId, setFotosPorId] = useState<Record<string, string | null>>({});
  const [loadingFoto, setLoadingFoto] = useState(false);
  const [fotoAtual, setFotoAtual] = useState<string | null>(ativoInicial?.foto || null);

  React.useEffect(() => {
    let cancelado = false;
    fetch(`/api/livro-do-mes?ano=${anoTimeline}&summary=1&limit=30`)
      .then(r => r.json())
      .then(result => {
        if (cancelado) return;
        const data = Array.isArray(result) ? result : result?.data;
        if (!Array.isArray(data)) return;
        setFotosPorId(prev => {
          const next = { ...prev };
          for (const item of data) {
            if (item?.id && item?.foto) {
              next[item.id] = item.foto;
            }
          }
          return next;
        });
      })
      .catch(() => {});
    return () => { cancelado = true; };
  }, [anoTimeline]);

  React.useEffect(() => {
    if (!ativo) {
      setFotoAtual(null);
      return;
    }
    const cached = fotosPorId[ativo.id] || ativo.foto;
    if (cached) {
      setFotoAtual(cached);
      setLoadingFoto(false);
      return;
    }
    setLoadingFoto(true);
    fetch(`/api/livro-do-mes?id=${ativo.id}`)
      .then(r => r.json())
      .then(data => {
        const foto = data?.foto || null;
        setFotoAtual(foto);
        if (foto) {
          setFotosPorId(prev => ({ ...prev, [ativo.id]: foto }));
        }
      })
      .catch(() => setFotoAtual(null))
      .finally(() => setLoadingFoto(false));
  }, [ativo, fotosPorId]);

  function statusMes(r: RodaLiteraria): 'passado' | 'atual' | 'futuro' {
    const ano = r.ano ?? anoAtual;
    if (ano < anoAtual) return 'passado';
    if (ano > anoAtual) return 'futuro';
    const n = mesNum(r);
    if (n < mesAtual) return 'passado';
    if (n === mesAtual) return 'atual';
    return 'futuro';
  }

  const anos = [...new Set([anoAtual, ...livros.map(r => r.ano ?? anoAtual)])].sort((a, b) => b - a);
  const ativoAno = ativo?.ano ?? null;
  const isPastAtivo = ativoAno !== null && ativoAno < anoAtual;
  const livrosDoAnoTimeline = livros
    .filter(r => (r.ano ?? anoAtual) === anoTimeline)
    .sort((a, b) => mesNum(a) - mesNum(b));

  const selecionarLivro = (item: RodaLiteraria) => {
    setAtivo(item);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  return (
    <main className="w-full px-5 md:px-10 lg:px-14 pt-2 space-y-12 relative z-10">
      {livros.length === 0 && (
        <div className="text-center text-sm opacity-50 py-20 bg-white rounded-3xl border border-[#2E6F73]/15">
          Nenhum livro cadastrado ainda.
        </div>
      )}
          {/* PALCO MARCANTE: ANÚNCIO DO LIVRO DO MÊS */}
          {ativo && (
            <section className="relative overflow-hidden rounded-[2rem] bg-white border border-[#2E6F73]/20 shadow-[0_20px_60px_rgba(46,111,115,0.10)] animate-in fade-in duration-500">
              {/* Faixa superior de anúncio em Aqua Splash */}
              <div className="bg-[#86C7C6] px-6 md:px-10 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#122D34]/10">
                <div className="flex items-center gap-3">
                  <span className="h-3 w-3 rounded-full bg-[#122D34] animate-pulse" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#122D34]">
                    {statusMes(ativo) === 'atual'
                      ? 'Anúncio Oficial · Leitura Deste Mês'
                      : statusMes(ativo) === 'futuro'
                        ? 'Próxima Leitura do Clube'
                        : 'Acervo de Leituras Realizadas'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-1 rounded-full bg-white text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    {ativo.mes} {ativo.ano}
                  </span>
                </div>
              </div>

              <div className="p-6 md:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative">
                <div className="pointer-events-none absolute -bottom-12 -right-12 w-56 h-56 rounded-full bg-[#D5EFED]/50" />

                {/* Capa em destaque */}
                <div className="lg:col-span-4 flex justify-center relative z-10">
                  <div className="relative p-4 bg-[#E2F3F1] rounded-3xl w-full max-w-[19rem] shadow-[0_18px_40px_rgba(18,45,52,0.10)]">
                    <div className={`aspect-3/4 relative rounded-2xl overflow-hidden bg-white ${isPastAtivo ? 'opacity-85' : ''}`}>
                      {loadingFoto ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F2FAF9] animate-pulse gap-4">
                          <div className="w-6 h-6 border-2 border-t-transparent border-[#2E6F73] rounded-full animate-spin" />
                        </div>
                      ) : fotoAtual ? (
                        <Image src={fotoAtual} alt={ativo.livro} fill className="object-cover" unoptimized />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#F2FAF9] border border-dashed border-[#2E6F73]/25 gap-3">
                          <PenTool size={30} className="text-[#2E6F73]/30" />
                          <span className="text-[10px] uppercase font-bold tracking-widest text-[#2E6F73]/50">Em Curadoria</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Informações principais do livro anunciado */}
                <div className="lg:col-span-8 space-y-6 relative z-10">
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-[0.26em] text-[#2E6F73]">
                      O livro escolhido para lermos juntas
                    </p>
                    <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-[-0.04em] leading-[0.95] text-[#122D34]">
                      {ativo.livro}
                    </h2>
                    <p className="text-sm md:text-base font-bold uppercase tracking-[0.2em] text-[#2E6F73] pt-1">
                      Por {ativo.autora}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#F7F1E6]/85 border border-[#2E6F73]/15 p-5 md:p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                      <Quote size={14} /> Sinopse da Leitura
                    </div>
                    <p className="text-sm md:text-base leading-relaxed text-[#122D34]/90">
                      &ldquo;{ativo.sinopse}&rdquo;
                    </p>
                  </div>

                  {/* Faixa de Logística & Progresso */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/15 p-4 space-y-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] block">Onde</span>
                      <div className="flex items-center gap-2 text-xs font-bold text-[#122D34]">
                        <MapPin size={14} className="text-[#2E6F73] shrink-0" />
                        <span>Biblioteca Nacional</span>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/15 p-4 space-y-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] block">Quando</span>
                      <div className="flex items-center gap-2 text-xs font-bold text-[#122D34]">
                        <Calendar size={14} className="text-[#2E6F73] shrink-0" />
                        <span>Último Domingo, 10h</span>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#D5EFED]/70 border border-[#2E6F73]/20 p-4 space-y-1.5">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] block">Encontro</span>
                      <div className="flex items-center gap-2 text-xs font-bold text-[#122D34]">
                        <Heart size={14} className="text-[#2E6F73] shrink-0" />
                        <span>Gratuito e Aberto</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* LINHA DO TEMPO INTERATIVA DE TODOS OS LIVROS LIDOS */}
          <section className="bg-white rounded-[2rem] border border-[#2E6F73]/15 p-6 md:p-10 shadow-[0_14px_40px_rgba(46,111,115,0.06)] space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#122D34]/10 pb-5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#2E6F73] block mb-1.5">
                  Nossa Travessia Literária
                </span>
                <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#122D34]">
                  Linha do Tempo dos Livros Lidos
                </h3>
              </div>

              {/* Seletor de Ano na Linha do Tempo */}
              <div className="flex flex-wrap items-center gap-2">
                {anos.map((ano) => {
                  const selecionado = ano === anoTimeline;
                  const isCurrent = ano === anoAtual;
                  const isPast = ano < anoAtual;
                  return (
                    <button
                      key={ano}
                      onClick={() => setAnoTimeline(ano)}
                      className={`px-4 py-2 rounded-full text-xs font-extrabold tracking-wide transition-all flex items-center gap-2 ${
                        selecionado
                          ? 'bg-[#122D34] text-white shadow-sm'
                          : 'bg-[#F2FAF9] text-[#122D34]/75 border border-[#2E6F73]/15 hover:bg-[#D5EFED]'
                      }`}
                    >
                      <span>{ano}</span>
                      <span className={`text-[9px] uppercase tracking-wider ${selecionado ? 'text-[#86C7C6]' : 'text-[#2E6F73]'}`}>
                        {isPast ? '✓ Encerrado' : isCurrent ? '· Em curso' : '· Em breve'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trilha da Linha do Tempo */}
            <div className="relative">
              {/* Linha conectora no desktop */}
              <div className="hidden lg:block absolute top-6 left-0 right-0 h-1 bg-[#D5EFED] rounded-full" />

              {livrosDoAnoTimeline.length === 0 ? (
                <p className="text-sm text-[#122D34]/65">Ainda não há livros cadastrados para {anoTimeline}.</p>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {livrosDoAnoTimeline.map((item, idx) => {
                  const status = statusMes(item);
                  const isAtivo = ativo?.id === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => selecionarLivro(item)}
                      className="group text-left flex flex-col gap-3 relative pt-0 lg:pt-2 focus:outline-none"
                    >
                      {/* Nó numerado na linha */}
                      <div className="flex items-center gap-3 relative z-10">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold border-2 transition-all shrink-0 ${
                            isAtivo
                              ? 'bg-[#122D34] text-white border-[#122D34] scale-110'
                              : status === 'atual'
                                ? 'bg-[#86C7C6] text-[#122D34] border-[#2E6F73]'
                                : 'bg-white text-[#2E6F73] border-[#86C7C6] group-hover:bg-[#D5EFED]'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center justify-between flex-1">
                          <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                            {item.mes}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full ${
                              status === 'atual'
                                ? 'bg-[#86C7C6] text-[#122D34]'
                                : status === 'passado'
                                  ? 'bg-[#F2FAF9] text-[#2E6F73]'
                                  : 'bg-[#F7F1E6] text-[#122D34]/65'
                            }`}
                          >
                            {status === 'atual' ? '● Lendo' : status === 'passado' ? '✓ Lido' : 'Em breve'}
                          </span>
                        </div>
                      </div>

                      {/* Card do livro na linha do tempo */}
                      <div
                        className={`w-full rounded-2xl p-4 border transition-all flex gap-3.5 items-center flex-1 ${
                          isAtivo
                            ? 'bg-[#E2F3F1] border-[#2E6F73] shadow-[0_10px_24px_rgba(46,111,115,0.12)]'
                            : 'bg-[#F2FAF9]/75 border-[#2E6F73]/15 group-hover:bg-[#F2FAF9] group-hover:border-[#2E6F73]/35'
                        }`}
                      >
                        <div className="w-14 h-20 rounded-xl overflow-hidden bg-white border border-[#2E6F73]/15 shrink-0 shadow-xs">
                          {(fotosPorId[item.id] || item.foto) ? (
                            <img src={(fotosPorId[item.id] || item.foto)!} alt={item.livro} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#2E6F73]/30">
                              <PenTool size={14} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-extrabold text-[#122D34] leading-snug line-clamp-2">
                            {item.livro}
                          </h4>
                          <p className="text-[11px] font-medium text-[#2E6F73] truncate mt-0.5">
                            {item.autora}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              )}
            </div>
          </section>
          {ativo && <DicaComments key={ativo.id} livroDoMesId={ativo.id} apareceNaGaleria />}
    </main>
  );
}
