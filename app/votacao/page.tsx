"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Book, ChevronDown, ChevronUp, CheckCircle2, History, ShoppingCart, Lock } from "lucide-react";
import { toast } from 'sonner';
import { AquaHeader } from '@/components/AquaHeader';

const azulPetroleo = "#2C3E50";
const ocre = "#CC7222";

interface Livro {
  id: string;
  titulo: string;
  autor: string;
  capaUrl: string | null;
  indicadoPor: string | null;
  votos: number;
  linkCompra?: string | null;
}

interface Historico {
  id: string;
  periodo: string;
  vencedorTitulo: string;
  vencedorAutor: string;
  vencedorVotos: number;
  totalVotos: number;
  porcentagem: number;
}

interface VotacaoState {
  ativa: boolean;
  prazo: string;
  livros: Livro[];
  historico: Historico[];
  permitirSugestoes: boolean;
  isLogged?: boolean;
  votoUsuario?: string | null;
}

export default function VotacaoPage() {
  const [dados, setDados] = useState<VotacaoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const limit = 10;
  const [votando, setVotando] = useState(false);
  const [votoAtual, setVotoAtual] = useState<string | null>(null);
  const [showSugestao, setShowSugestao] = useState(false);
  const [enviandoSugestao, setEnviandoSugestao] = useState(false);
  const [sugestao, setSugestao] = useState({ titulo: '', autor: '', capaUrl: '', indicadoPor: '' });

  const carregar = useCallback(async () => {
    try {
      const res = await fetch(`/api/votacao?page=${page}&limit=${limit}`, { cache: 'no-store' });
      const data = await res.json();
      setDados(data);
      setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });
      setVotoAtual(data.votoUsuario ?? null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { carregar(); }, [carregar]);

  const totalVotos = dados?.livros?.reduce((acc, l) => acc + l.votos, 0) || 0;
  const vencedor = dados?.livros?.[0] || null;
  const podeVotar = Boolean(dados?.isLogged && dados?.ativa && !votoAtual);

  const votar = async (livroId: string) => {
    if (!dados?.isLogged) {
      toast.error('Faça login no seu perfil para registrar seu voto.');
      return;
    }
    if (votoAtual) return toast.error('Seu perfil já votou nesta rodada!');
    if (!dados?.ativa) return toast.error('A votação está encerrada.');
    setVotando(true);
    try {
      const res = await fetch('/api/votacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opcaoId: livroId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao votar');
      setVotoAtual(livroId);
      toast.success('Voto registrado no seu perfil!');
      await carregar();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setVotando(false);
    }
  };

  const enviarSugestao = async () => {
    if (!dados?.permitirSugestoes) {
      return toast.error('Indicações estão fechadas no momento.');
    }
    if (!sugestao.titulo.trim() || !sugestao.autor.trim()) return toast.error('Preencha os campos.');
    setEnviandoSugestao(true);
    try {
      const res = await fetch('/api/livros', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...sugestao, isVotacao: true }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => null);
        throw new Error(error?.error || 'Erro ao indicar');
      }
      toast.success('Sugestão enviada!');
      setSugestao({ titulo: '', autor: '', capaUrl: '', indicadoPor: '' });
      setShowSugestao(false);
      await carregar();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setEnviandoSugestao(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm opacity-60 bg-[#F2FAF9] text-[#122D34]">Abrindo a votação do clube...</div>;

  return (
    <div className="min-h-screen pb-20 pt-18 lg:pt-20 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
      <AquaHeader
        eyebrow="O LIVRO DESTE MÊS SERÁ: · BRASÍLIA"
        badge={dados?.ativa ? `Votação Aberta · ${dados.prazo}` : 'Votação em Pausa'}
        title="O livro deste mês"
        highlight="será:"
        description="Escolher um livro é traçar o mapa da nossa próxima aventura coletiva. Qual das 4 opções vamos explorar? (1 voto por perfil)"
        meta={`${totalVotos} participações registradas`}
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-12 mt-4">
        {/* PAINEL SUPERIOR: STATUS DO PERFIL + LIDERANÇA */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Status do Perfil */}
          <div className="lg:col-span-5 rounded-3xl bg-[#86C7C6]/35 border border-[#2E6F73]/20 p-6 md:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
            <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/45" />
            <div className="relative z-10 space-y-3">
              <span className="inline-block px-3.5 py-1 rounded-full bg-white text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                Seu Perfil na Urna
              </span>

              {!dados?.isLogged ? (
                <>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] leading-tight">
                    Entre no seu perfil para votar
                  </h2>
                  <p className="text-sm text-[#122D34]/75">
                    Para manter a votação justa, cada leitora cadastrada tem direito a <strong>1 voto por edição</strong>.
                  </p>
                </>
              ) : votoAtual ? (
                <>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] leading-tight">
                    Voto confirmado com sucesso!
                  </h2>
                  <p className="text-sm text-[#2E6F73] font-medium">
                    Seu perfil já registrou 1 voto nesta rodada. Acompanhe o placar ao lado.
                  </p>
                </>
              ) : !dados?.ativa ? (
                <>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] leading-tight">
                    Votação pausada no momento
                  </h2>
                  <p className="text-sm text-[#122D34]/75">
                    Aguarde a abertura da próxima rodada para escolher o próximo livro do mês.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] leading-tight">
                    Escolha o próximo livro do clube
                  </h2>
                  <p className="text-sm text-[#122D34]/75">
                    Seu perfil está liberado para registrar <strong>1 voto</strong> entre os títulos abaixo.
                  </p>
                </>
              )}
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#122D34]/12">
              <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#122D34]">
                {totalVotos} {totalVotos === 1 ? 'voto registrado' : 'votos registrados'}
              </div>
              {!dados?.isLogged ? (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                >
                  <Lock size={12} /> Entrar para votar
                </Link>
              ) : votoAtual ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                  <CheckCircle2 size={13} /> 1 voto utilizado
                </span>
              ) : null}
            </div>
          </div>

          {/* Liderança Atual */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm flex flex-col justify-center">
            {totalVotos > 0 && vencedor ? (
              <div className="flex flex-col sm:flex-row gap-6 items-center">
                <div className="p-2.5 bg-[#E2F3F1] rounded-2xl shrink-0">
                  <div className="w-28 h-40 overflow-hidden rounded-xl bg-white shadow-sm">
                    {vencedor.capaUrl ? (
                      <img src={vencedor.capaUrl} alt={vencedor.titulo} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#2E6F73]/30"><Book size={32} /></div>
                    )}
                  </div>
                </div>
                <div className="space-y-2 flex-1 text-center sm:text-left">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#D5EFED] text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                    ★ Preferido do Momento
                  </span>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] tracking-tight leading-tight">
                    {vencedor.titulo}
                  </h2>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                    por {vencedor.autor}
                  </p>
                  <div className="pt-2 flex items-baseline justify-center sm:justify-start gap-3">
                    <span className="text-4xl font-extrabold text-[#2E6F73]">
                      {Math.round((vencedor.votos / totalVotos) * 100)}%
                    </span>
                    <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#122D34]/55">
                      ({vencedor.votos} {vencedor.votos === 1 ? 'voto' : 'votos'})
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 space-y-2">
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#F2FAF9] text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                  Placar ao Vivo
                </span>
                <p className="text-lg font-extrabold text-[#122D34]">Nenhum voto registrado ainda</p>
                <p className="text-sm text-[#122D34]/65">Seja a primeira leitora a escolher o livro deste mês!</p>
              </div>
            )}
          </div>
        </section>

        {/* AS 4 OPÇÕES EM CARTAZES VERTICAIS */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-3">
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#122D34]">
              Opções para Leitura
            </h2>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
              {dados?.livros?.length || 0} títulos na disputa
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            {dados?.livros.map((livro, idx) => {
              const pct = totalVotos > 0 ? Math.round((livro.votos / totalVotos) * 100) : 0;
              const foiVotado = votoAtual === livro.id;

              return (
                <article
                  key={livro.id}
                  className={`group bg-white rounded-3xl overflow-hidden flex flex-col transition-all border ${
                    foiVotado
                      ? 'border-[#2E6F73] ring-2 ring-[#86C7C6] shadow-[0_18px_40px_rgba(46,111,115,0.14)]'
                      : 'border-[#2E6F73]/15 hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(46,111,115,0.10)]'
                  }`}
                >
                  {/* Topo do Cartaz */}
                  <div className={`px-5 py-3 flex items-center justify-between border-b ${
                    foiVotado ? 'bg-[#86C7C6] border-[#2E6F73]/20' : 'bg-[#F2FAF9] border-[#2E6F73]/10'
                  }`}>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#122D34]">
                      Opção {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-xs font-extrabold text-[#2E6F73]">
                      {pct}%
                    </span>
                  </div>

                  {/* Capa */}
                  <div className="p-5 pb-0">
                    <div className="p-3 bg-[#E2F3F1] rounded-2xl">
                      <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white shadow-xs">
                        {livro.capaUrl ? (
                          <img
                            src={livro.capaUrl}
                            alt={livro.titulo}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#2E6F73]/30">
                            <Book size={32} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Título, barra e botão */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-lg font-extrabold text-[#122D34] leading-snug line-clamp-2">
                        {livro.titulo}
                      </h3>
                      <p className="text-xs font-bold text-[#2E6F73]">
                        por {livro.autor}
                      </p>
                      {livro.indicadoPor && (
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#122D34]/50 font-bold pt-0.5">
                          Indicado por {livro.indicadoPor}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="space-y-1.5">
                        <div className="h-2 w-full rounded-full bg-[#E2F3F1] overflow-hidden">
                          <div
                            className="h-full transition-all duration-700 rounded-full bg-[#2E6F73]"
                            style={{ width: `${pct}%`, opacity: foiVotado || idx === 0 ? 1 : 0.65 }}
                          />
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#122D34]/55 text-right">
                          {livro.votos} {livro.votos === 1 ? 'voto' : 'votos'}
                        </p>
                      </div>

                      <button
                        onClick={() => votar(livro.id)}
                        disabled={votando || !podeVotar}
                        className={`w-full py-3 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] transition-all ${
                          foiVotado
                            ? 'bg-[#2E6F73] text-white shadow-sm'
                            : !podeVotar
                              ? 'bg-[#F2FAF9] text-[#122D34]/40 cursor-not-allowed'
                              : 'bg-[#122D34] text-white hover:bg-[#2E6F73]'
                        }`}
                      >
                        {foiVotado
                          ? '✓ Sua Escolha'
                          : votoAtual
                            ? 'Voto Já Registrado'
                            : !dados?.isLogged
                              ? 'Entre para votar'
                              : !dados?.ativa
                                ? 'Votação Pausada'
                                : 'Votar neste livro'}
                      </button>

                      {livro.linkCompra && (
                        <a
                          href={livro.linkCompra}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 w-full text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73] hover:underline"
                        >
                          <ShoppingCart size={12} /> Ver livro
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {!loading && pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35 disabled:cursor-not-allowed"
              >
                ← Anterior
              </button>
              <span className="text-xs font-bold text-[#122D34]/65">Página {page} de {pagination.pages}</span>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={!pagination.hasMore}
                className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35 disabled:cursor-not-allowed"
              >
                Próxima →
              </button>
            </div>
          )}
        </section>

        {/* ÁREA DE SUGESTÃO (EXIBIDA APENAS QUANDO O ADMIN ABRIR) */}
        {dados?.permitirSugestoes && (
          <section>
            <div className="bg-[#F7F1E6]/80 border border-[#2E6F73]/15 rounded-3xl overflow-hidden">
              <button
                onClick={() => !votoAtual && setShowSugestao(!showSugestao)}
                className={`w-full p-6 md:p-8 text-left transition-colors ${votoAtual ? 'cursor-default opacity-50' : 'hover:bg-[#F7F1E6]'}`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block mb-1">
                      Indicação de Leitura
                    </span>
                    <h3 className="text-xl md:text-2xl font-extrabold text-[#122D34]">Alguma sugestão em mente?</h3>
                  </div>
                  {!votoAtual && (showSugestao ? <ChevronUp size={20} className="text-[#2E6F73]" /> : <ChevronDown size={20} className="text-[#2E6F73]" />)}
                </div>
              </button>
              {showSugestao && !votoAtual && (
                <div className="px-6 md:px-8 pb-8 space-y-4 pt-2 animate-in slide-in-from-top-2">
                  <div className="grid md:grid-cols-2 gap-4">
                    <input
                      placeholder="Título *"
                      className="p-3.5 rounded-xl border border-[#2E6F73]/20 bg-white text-sm text-[#122D34] outline-none"
                      value={sugestao.titulo}
                      onChange={e => setSugestao({ ...sugestao, titulo: e.target.value })}
                    />
                    <input
                      placeholder="Autor(a) *"
                      className="p-3.5 rounded-xl border border-[#2E6F73]/20 bg-white text-sm text-[#122D34] outline-none"
                      value={sugestao.autor}
                      onChange={e => setSugestao({ ...sugestao, autor: e.target.value })}
                    />
                  </div>
                  <button
                    onClick={enviarSugestao}
                    disabled={enviandoSugestao}
                    className="bg-[#2E6F73] hover:bg-[#122D34] text-white px-7 py-3 rounded-full text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                  >
                    {enviandoSugestao ? 'Enviando...' : 'Registrar Indicação'}
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* HISTÓRICO */}
        {dados?.historico && dados.historico.length > 0 && (
          <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-10 space-y-6">
            <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
              <div className="flex items-center gap-2.5 text-[#2E6F73]">
                <History size={16} />
                <h3 className="text-[10px] font-bold uppercase tracking-[0.26em]">Memória de Escolhas</h3>
              </div>
              <span className="h-2.5 w-2.5 rounded-full bg-[#86C7C6]" />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {dados.historico.map(h => (
                <div key={h.id} className="flex items-center gap-4 p-4 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 bg-[#86C7C6]/45 text-[#122D34] text-xs font-extrabold">
                    {h.porcentagem}%
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">{h.periodo}</p>
                    <h4 className="text-sm font-extrabold text-[#122D34] truncate">{h.vencedorTitulo}</h4>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#122D34]/55 truncate">{h.vencedorAutor}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </main>
    </div>
  );
}