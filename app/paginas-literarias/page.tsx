"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ChevronDown, ChevronUp, History, Sparkles, Trophy } from "lucide-react";
import { AquaHeader } from "@/components/AquaHeader";
import { ConchinhaIcon, SeloBadge } from "@/components/SeloBadge";
import { normalizeDateValue } from "@/lib/utils";
import MissaoColetiva from "./MissaoColetiva";

interface Regra {
  acao: string;
  titulo: string;
  descricao: string;
  pontos: number;
  limiteDiario: number | null;
  limiteTexto: string;
}

interface Selo {
  codigo: string;
  nome: string;
  minimo: number;
  descricao: string;
}

interface RankingItem {
  posicao: number;
  id: string;
  nome: string;
  avatarUrl: string | null;
  conchinhas: number;
  selo: Selo;
}

interface ExtratoItem {
  id: string;
  acao: string;
  descricao: string;
  pontos: number;
  createdAt: string | number | Date | null;
}

interface MeuPerfil {
  id: string;
  nome: string;
  email: string;
  conchinhas: number;
  selo: Selo;
  proximoSelo: Selo | null;
  posicao: number | null;
  extrato: ExtratoItem[];
}

const ACAO_LINKS: Record<string, { href: string; label: string }> = {
  login_diario: { href: "/meu-perfil", label: "Ver meu perfil" },
  comentario: { href: "/a-gente-falou-na-roda", label: "Ir para o Blog" },
  curtida_blog: { href: "/a-gente-falou-na-roda", label: "Curtir no Blog" },
  curtida_comentario: { href: "/a-gente-falou-na-roda", label: "Ver discussões" },
  post_blog: { href: "/a-gente-falou-na-roda", label: "Escrever no Blog" },
  missao_leituras_mes: { href: "/a-gente-falou-na-roda", label: "Compartilhar leitura" },
  missao_livros_favoritos: { href: "/a-gente-falou-na-roda", label: "Compartilhar favorito" },
  missao_visita_3: { href: "/", label: "Explorar o clube" },
  missao_visita_5: { href: "/", label: "Explorar o clube" },
  missao_comentario_dias: { href: "/a-gente-falou-na-roda", label: "Comentar no blog" },
  missao_comentario_posts: { href: "/a-gente-falou-na-roda", label: "Ver publicações" },
  missao_resposta: { href: "/a-gente-falou-na-roda", label: "Responder no blog" },
  missao_explorar: { href: "/", label: "Explorar o clube" },
  missao_coletiva: { href: "/paginas-literarias#missao-coletiva", label: "Ver missão da semana" },
  missao_tres_semanas: { href: "/", label: "Participar" },
  missao_anotacao_livro: { href: "/a-gente-falou-na-roda", label: "Escrever no blog" },
  missao_resenha_livro: { href: "/a-gente-falou-na-roda", label: "Escrever resenha" },
  missao_voto_comentario: { href: "/a-gente-falou-na-roda", label: "Comentar no blog" },
  missao_roda_reflexao: { href: "/quero-falar-na-roda", label: "Entrar na fila" },
  votacao: { href: "/o-livro-deste-mes-sera", label: "Votar agora" },
  sorteio: { href: "/eu-vou-ganhar", label: "Participar" },
  roda_vozes: { href: "/quero-falar-na-roda", label: "Quero falar na roda" },
  roda_online_reflexao: { href: "/roda-on-line", label: "Ir para Roda On-line" },
  evento_rsvp: { href: "/eventos", label: "Ver Eventos" },
  perfil_foto: { href: "/meu-perfil", label: "Colocar foto" },
};

export default function ConchinhasPage() {
  const [regras, setRegras] = useState<Regra[]>([]);
  const [selos, setSelos] = useState<Selo[]>([]);
  const [ranking, setRanking] = useState<RankingItem[]>([]);
  const [mostrarRankingCompleto, setMostrarRankingCompleto] = useState(false);
  const [mostrarTabelaPontos, setMostrarTabelaPontos] = useState(false);
  const [meuPerfil, setMeuPerfil] = useState<MeuPerfil | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch("/api/paginasliterarias", { cache: "no-store" });
        const data = await res.json();
        setRegras(Array.isArray(data.regras) ? data.regras : []);
        setSelos(Array.isArray(data.selos) ? data.selos : []);
        setRanking(Array.isArray(data.ranking) ? data.ranking : []);
        setMeuPerfil(data.meuPerfil ?? null);
      } catch (err) {
        console.error("Erro ao carregar Conchinhas:", err);
      } finally {
        setLoading(false);
      }
    }
    carregar();
    window.addEventListener('missoes:atualizadas', carregar);
    return () => window.removeEventListener('missoes:atualizadas', carregar);
  }, []);

  const formatData = (val: string | number | Date | null) => {
    if (!val) return "";
    const d = normalizeDateValue(val);
    if (!d) return "";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  };

  const progressoPct = meuPerfil?.proximoSelo
    ? Math.min(
        100,
        Math.round(
          ((meuPerfil.conchinhas - meuPerfil.selo.minimo) /
            Math.max(1, meuPerfil.proximoSelo.minimo - meuPerfil.selo.minimo)) *
            100
        )
      )
    : 100;

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden"
      style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}
    >
      <AquaHeader
        eyebrow="GAMIFICAÇÃO DO CLUBE · SUA PARTICIPAÇÃO"
        badge="Ranking & Selos Literários"
        title="Páginas"
        highlight="Literárias"
        headingColor="#C88196"
        description="Cada interação no site vale Páginas Literárias! A contagem começa em 1º de janeiro de 2027 e recomeça a cada ano; o histórico anterior é preservado."
        meta="Interaja · Acumule · Conquiste selos"
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        <MissaoColetiva />
        {/* PAINEL DE PONTUAÇÃO E EXPLICAÇÃO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Saldo & Selo Atual */}
          <div className="lg:col-span-6 rounded-3xl bg-[#86C7C6]/40 border border-[#2E6F73]/20 p-6 md:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
            <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/45" />
            {loading ? (
              <p className="text-sm font-medium opacity-60 py-8">Contando suas Páginas Literárias...</p>
            ) : meuPerfil ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
                  <SeloBadge codigo={meuPerfil.selo.codigo} nome={meuPerfil.selo.nome} size="sm" />
                  {meuPerfil.posicao && (
                    <span className="px-3.5 py-1.5 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.18em]">
                      #{meuPerfil.posicao} no Ranking
                    </span>
                  )}
                </div>

                <div className="relative z-10 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#C88196]">
                    Seu saldo de Páginas Literárias
                  </p>
                  <div className="flex items-baseline gap-3">
                    <span className="text-5xl md:text-6xl font-extrabold tracking-tight text-[#122D34]">
                      {meuPerfil.conchinhas}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-base md:text-lg font-extrabold text-[#2E6F73]">
                      <ConchinhaIcon size={18} /> Páginas Literárias
                    </span>
                  </div>
                </div>

                <div className="relative z-10 space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#122D34]/80">
                    <span>
                      {meuPerfil.proximoSelo
                        ? `Próximo selo: ${meuPerfil.proximoSelo.nome}`
                        : "Você alcançou o selo máximo!"}
                    </span>
                    {meuPerfil.proximoSelo && (
                      <span>
                        faltam {meuPerfil.proximoSelo.minimo - meuPerfil.conchinhas}
                      </span>
                    )}
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/80 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2E6F73] transition-all duration-700"
                      style={{ width: `${progressoPct}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="relative z-10 space-y-4 py-4">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white text-[10px] font-bold uppercase tracking-[0.2em] text-[#C88196]">
                  <ConchinhaIcon size={13} /> Comece a juntar
                </span>
                <h2 className="text-2xl md:text-3xl font-extrabold text-[#C88196]">
                  Entre na sua conta para acumular Páginas Literárias
                </h2>
                <p className="text-sm text-[#122D34]/80">
                  Cada visita, comentário, resenha e voto soma Páginas Literárias no seu perfil.
                </p>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                >
                  Entrar no Clube
                </Link>
              </div>
            )}
          </div>

          {/* O que são as Páginas Literárias */}
          <div className="lg:col-span-6 rounded-3xl bg-white border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-[#C88196]">
                <Sparkles size={20} />
                <span className="text-[10px] font-bold uppercase tracking-[0.24em]">
                  Sua participação no Clube
                </span>
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold text-[#C88196] tracking-tight">
                O que são as Páginas Literárias?
              </h2>
              <p className="text-sm leading-relaxed text-[#122D34]/80">
                Páginas Literárias são pontos que você acumula ao participar do site. Visitas, comentários, resenhas e votos somam pontos e ajudam a acompanhar sua trajetória como leitora.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#C88196] block mb-1">
                  01 · Interaja
                </span>
                <p className="text-xs font-medium text-[#122D34]/80">
                  Faça check-in, comente, escreva resenhas e participe das rodas.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#C88196] block mb-1">
                  02 · Suba de Selo
                </span>
                <p className="text-xs font-medium text-[#122D34]/80">
                  Conquiste selos exclusivos de leitora e apareça no ranking.
                </p>
              </div>
              <div className="rounded-2xl bg-[#F7F1E6] border border-[#2E6F73]/15 p-4">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#C88196] block mb-1">
                  03 · Acompanhe
                </span>
                <p className="text-xs font-medium text-[#122D34]/80">
                  Acompanhe sua pontuação e sua posição no ranking do Clube.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SELOS DE LEITORA */}
        <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#C88196] block mb-1">
                Níveis do Clube
              </span>
              <h2 className="text-2xl font-extrabold text-[#C88196] tracking-tight">
                Selos de Leitora
              </h2>
            </div>
            <Award size={20} className="text-[#2E6F73]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {selos.map((selo) => {
              const conquistado = meuPerfil ? meuPerfil.conchinhas >= selo.minimo : false;
              return (
                <div
                  key={selo.nome}
                  className={`rounded-2xl p-5 border flex flex-col items-center text-center gap-3 transition-all ${
                    conquistado
                      ? "bg-[#D5EFED]/70 border-[#2E6F73]/30 shadow-xs"
                      : "bg-[#F2FAF9]/60 border-[#2E6F73]/12 opacity-80"
                  }`}
                >
                  <SeloBadge codigo={selo.codigo} nome={selo.nome} size="md" />
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] px-2.5 py-0.5 rounded-full bg-white border border-[#2E6F73]/15">
                    {selo.minimo}+ <ConchinhaIcon size={11} />
                  </span>
                  <h3 className="text-sm font-extrabold text-[#C88196]">{selo.nome}</h3>
                  <p className="text-xs text-[#122D34]/75 leading-relaxed">{selo.descricao}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* TABELA DE PONTOS */}
        <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#122D34]/10 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#C88196] block mb-1">
                Tabela Oficial de Pontos
              </span>
              <h2 className="text-2xl md:text-3xl font-extrabold text-[#C88196] tracking-tight">
                Como ganhar Páginas Literárias
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-3.5 py-1.5 rounded-full bg-[#F7F1E6] text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                Com limite diário anti-spam
              </span>
              <button
                type="button"
                aria-expanded={mostrarTabelaPontos}
                aria-controls="tabela-pontos"
                onClick={() => setMostrarTabelaPontos((atual) => !atual)}
                className="inline-flex items-center gap-2 rounded-full border border-[#2E6F73]/25 px-4 py-2 text-xs font-bold text-[#2E6F73] transition-colors hover:bg-[#D5EFED]"
              >
                {mostrarTabelaPontos ? "Minimizar tabela" : "Ver tabela de pontos"}
                {mostrarTabelaPontos ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div
            id="tabela-pontos"
            hidden={!mostrarTabelaPontos}
            className={mostrarTabelaPontos ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" : "hidden"}
          >
            {regras.map((regra) => {
              const link = ACAO_LINKS[regra.acao];
              return (
                <div
                  key={regra.acao}
                  className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/15 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#86C7C6] text-[#122D34] text-xs font-extrabold">
                        {regra.acao === "comentario" ? "+5 ou +10" : `+${regra.pontos}`} Páginas
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#2E6F73]">
                        {regra.limiteTexto}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#C88196] pt-1">
                      {regra.titulo}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#122D34]/75">
                      {regra.descricao}
                    </p>
                  </div>
                  {link && (
                    <Link
                      href={link.href}
                      className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] hover:text-[#122D34] transition-colors"
                    >
                      {link.label} →
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* RANKING + EXTRATO */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Ranking */}
          <div className={`${meuPerfil ? "lg:col-span-7" : "lg:col-span-12"} bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-5`}>
            <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
              <div className="flex items-center gap-2.5">
                <Trophy size={18} className="text-[#2E6F73]" />
                <h2 className="text-xl font-extrabold text-[#C88196]">Ranking das Leitoras</h2>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                {mostrarRankingCompleto && ranking.length > 7 ? `${ranking.length} leitoras` : `Top ${Math.min(ranking.length, 7)}`}
              </span>
            </div>

            {ranking.length === 0 ? (
              <p className="text-sm text-[#122D34]/60 py-6 text-center">
                Nenhuma pontuação registrada ainda. Comece interagindo pelo site!
              </p>
            ) : (
              <div id="ranking-leitoras-lista" className="space-y-2.5">
                {(mostrarRankingCompleto ? ranking : ranking.slice(0, 7)).map((item) => (
                  <Link
                    key={item.id}
                    href={`/leitoras/${item.id}`}
                    className={`group flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition-colors ${
                      meuPerfil?.id === item.id
                        ? "bg-[#86C7C6]/40 border-[#2E6F73] hover:bg-[#86C7C6]/55"
                        : "bg-[#F2FAF9] border-[#2E6F73]/12 hover:border-[#2E6F73]/40 hover:bg-[#E7F5F3]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          item.posicao <= 3
                            ? "bg-[#122D34] text-white"
                            : "bg-white text-[#2E6F73]"
                        }`}
                      >
                        {item.posicao}º
                      </span>
                      <div className="w-11 h-11 rounded-full overflow-hidden bg-[#D5EFED] border-2 border-white shadow-sm flex items-center justify-center shrink-0">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.nome}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-extrabold text-[#2E6F73]">
                            {item.nome.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-extrabold text-[#122D34] truncate group-hover:text-[#2E6F73] group-hover:underline">
                          {item.nome}
                        </p>
                        <SeloBadge codigo={item.selo.codigo} nome={item.selo.nome} size="sm" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] opacity-75 group-hover:opacity-100">
                        Ver perfil →
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white text-xs font-extrabold text-[#122D34] border border-[#2E6F73]/15">
                        {item.conchinhas} <ConchinhaIcon size={12} className="text-[#2E6F73]" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
            {ranking.length > 7 && (
              <button
                type="button"
                aria-controls="ranking-leitoras-lista"
                aria-expanded={mostrarRankingCompleto}
                onClick={() => setMostrarRankingCompleto((atual) => !atual)}
                className="w-full rounded-full border border-[#2E6F73]/25 px-5 py-3 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
              >
                {mostrarRankingCompleto ? "Mostrar menos" : "Ver ranking completo"}
              </button>
            )}
          </div>

          {/* Extrato da Leitora */}
          {meuPerfil && (
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <History size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#C88196]">Meu Extrato</h2>
                </div>
                <Sparkles size={16} className="text-[#2E6F73]" />
              </div>

              {meuPerfil.extrato.length === 0 ? (
                <p className="text-sm text-[#122D34]/60 py-6 text-center">
                  Suas próximas interações aparecerão aqui!
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {meuPerfil.extrato.map((mov) => (
                    <div
                      key={mov.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#122D34] truncate">
                          {mov.descricao}
                        </p>
                        <p className="text-[10px] uppercase tracking-[0.14em] text-[#122D34]/50 font-bold">
                          {formatData(mov.createdAt)}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2E6F73] shrink-0">
                        {mov.pontos > 0 ? `+${mov.pontos}` : mov.pontos} <ConchinhaIcon size={12} />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
