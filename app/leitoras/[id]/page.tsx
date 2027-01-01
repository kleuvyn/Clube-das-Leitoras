"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Feather,
  Heart,
  Loader2,
  MessageSquareText,
  Sparkles,
  Trophy,
  User as UserIcon,
} from "lucide-react";
import { AquaHeader } from "@/components/AquaHeader";
import { ConchinhaIcon, SeloBadge } from "@/components/SeloBadge";
import { HalfRating } from "@/components/calendario/HalfRating";
import { normalizeDateValue } from "@/lib/utils";

interface Selo {
  codigo: string;
  nome: string;
  minimo: number;
  descricao: string;
}

interface PerfilColega {
  leitora: {
    id: string;
    nome: string;
    avatarUrl: string | null;
    tempoClube: string | null;
    ehMeuPerfil: boolean;
  };
  paginas: {
    total: number;
    posicao: number | null;
    selo: Selo;
    proximoSelo: Selo | null;
  };
  caderno: {
    ano: number;
    resumo: {
      metaAnual: number;
      totalLidosAno: number;
      lendoAgora: number;
      planejadosAno: number;
    };
    lendoAtualmente: Array<{
      bookName: string;
      author: string | null;
      coverUrl: string | null;
      progressPercent: number;
      currentPage: number;
      totalPages: number;
    }>;
    ultimosLidos: Array<{
      bookName: string;
      author: string | null;
      coverUrl: string | null;
      rating: number | null;
      endDate: string | null;
    }>;
    ultimasAtualizacoes: Array<{
      id: number;
      bookName: string;
      bookAuthor: string | null;
      postType: string;
      content: string;
      rating: number | null;
      groupTag: string | null;
      createdAt: string;
    }>;
  };
  publicacoesBlog: Array<{
    id: string;
    categoria: string;
    titulo: string;
    descricao: string;
    curtidas: number;
    createdAt: number | string | null;
  }>;
}

export default function PerfilColegaPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [perfil, setPerfil] = useState<PerfilColega | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    async function carregar() {
      setLoading(true);
      setAuthRequired(false);
      setError(null);
      try {
        const res = await fetch(`/api/leitoras/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          if (!cancelled) setAuthRequired(true);
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Não foi possível carregar o perfil da colega.");
        }
        if (!cancelled) setPerfil(data);
      } catch (err: any) {
        if (!cancelled) setError(err?.message || "Erro ao carregar perfil da colega.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    carregar();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const formatData = (val: string | number | Date | null | undefined) => {
    if (!val) return "";
    const d = normalizeDateValue(val);
    if (!d) return "";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  };

  const metaPct = perfil
    ? Math.min(
        100,
        Math.round(
          (perfil.caderno.resumo.totalLidosAno / Math.max(1, perfil.caderno.resumo.metaAnual)) * 100
        )
      )
    : 0;

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden"
      style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}
    >
      <AquaHeader
        eyebrow="COMUNIDADE · PERFIL DA LEITORA"
        badge={perfil ? perfil.paginas.selo.nome : "Clube das Leitoras"}
        title={perfil ? perfil.leitora.nome : "Perfil da"}
        highlight={perfil ? "" : "Colega"}
        headingColor="#C88196"
        description={
          perfil
            ? "Acompanhe as leituras, a posição no ranking e as contribuições desta leitora no Clube."
            : "Conheça a jornada literária das colegas do Clube."
        }
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-8 relative z-10">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/paginas-literarias"
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2E6F73]/20 px-4 py-2 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
          >
            <ArrowLeft size={14} /> Voltar ao Ranking
          </Link>
          <Link
            href="/calendario/feed"
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2E6F73]/20 px-4 py-2 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
          >
            <BookOpen size={14} /> Caderno Literário
          </Link>
        </div>

        {loading && (
          <div className="rounded-3xl bg-white border border-[#2E6F73]/15 p-12 flex items-center justify-center gap-3 text-sm font-medium text-[#2E6F73]">
            <Loader2 size={18} className="animate-spin" /> Carregando perfil da colega...
          </div>
        )}

        {!loading && authRequired && (
          <div className="rounded-3xl bg-white border border-[#2E6F73]/15 p-8 md:p-10 text-center space-y-4 max-w-xl mx-auto">
            <h2 className="text-xl font-extrabold text-[#C88196]">
              Entre na sua conta para ver o perfil das colegas
            </h2>
            <p className="text-sm text-[#122D34]/75">
              Os perfis de leitura e atividades das integrantes são exclusivos para membros do Clube.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-6 py-3 text-xs font-bold uppercase tracking-[0.18em] transition-colors"
            >
              Entrar no Clube
            </Link>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-rose-700">{error}</p>
            <Link
              href="/paginas-literarias"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2E6F73] hover:underline"
            >
              Voltar para Páginas Literárias
            </Link>
          </div>
        )}

        {!loading && perfil && (
          <>
            {/* Cabeçalho do perfil + Páginas Literárias */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-3xl bg-[#86C7C6]/40 border border-[#2E6F73]/20 p-6 md:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center gap-5">
                  <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white bg-[#E2F3F1] shadow-md flex items-center justify-center shrink-0">
                    {perfil.leitora.avatarUrl ? (
                      <img
                        src={perfil.leitora.avatarUrl}
                        alt={perfil.leitora.nome}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserIcon size={36} className="text-[#2E6F73]/60" />
                    )}
                  </div>

                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeloBadge
                        codigo={perfil.paginas.selo.codigo}
                        nome={perfil.paginas.selo.nome}
                        size="sm"
                      />
                      {perfil.paginas.posicao && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.16em]">
                          <Trophy size={11} /> #{perfil.paginas.posicao} no Ranking
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl md:text-3xl font-extrabold text-[#122D34] truncate">
                      {perfil.leitora.nome}
                    </h2>
                    {perfil.leitora.tempoClube && (
                      <p className="text-xs font-bold text-[#2E6F73]">
                        No clube: {perfil.leitora.tempoClube}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#2E6F73]/15">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-4xl font-extrabold text-[#122D34]">
                      {perfil.paginas.total}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2E6F73]">
                      <ConchinhaIcon size={16} /> Páginas Literárias
                    </span>
                  </div>

                  {perfil.leitora.ehMeuPerfil && (
                    <Link
                      href="/meu-perfil"
                      className="rounded-full bg-white px-4 py-2 text-xs font-bold text-[#2E6F73] border border-[#2E6F73]/20 hover:bg-[#D5EFED] transition-colors"
                    >
                      Editar meu perfil
                    </Link>
                  )}
                </div>
              </div>

              {/* Resumo Caderno Literário */}
              <div className="lg:col-span-5 rounded-3xl bg-white border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm flex flex-col justify-between gap-5">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C88196]">
                    Caderno Literário · {perfil.caderno.ano}
                  </span>
                  <h3 className="text-xl font-extrabold text-[#C88196]">
                    Meta e Leituras do Ano
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-3.5 text-center">
                    <CheckCircle2 size={16} className="mx-auto text-[#2E6F73] mb-1" />
                    <p className="text-2xl font-extrabold text-[#122D34]">
                      {perfil.caderno.resumo.totalLidosAno}
                    </p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73]">
                      Lidos
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-3.5 text-center">
                    <BookOpen size={16} className="mx-auto text-[#C88196] mb-1" />
                    <p className="text-2xl font-extrabold text-[#122D34]">
                      {perfil.caderno.resumo.lendoAgora}
                    </p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73]">
                      Lendo
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-3.5 text-center">
                    <Bookmark size={16} className="mx-auto text-[#2E6F73] mb-1" />
                    <p className="text-2xl font-extrabold text-[#122D34]">
                      {perfil.caderno.resumo.planejadosAno}
                    </p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73]">
                      Quero ler
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#122D34]/80">
                    <span>Meta anual: {perfil.caderno.resumo.metaAnual} livros</span>
                    <span>{metaPct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#F2FAF9] overflow-hidden border border-[#2E6F73]/10">
                    <div
                      className="h-full rounded-full bg-[#2E6F73] transition-all duration-700"
                      style={{ width: `${metaPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Lendo atualmente */}
            <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <BookOpen size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#C88196]">Lendo Atualmente</h2>
                </div>
                <span className="text-xs font-bold text-[#2E6F73]">
                  {perfil.caderno.lendoAtualmente.length} livro(s)
                </span>
              </div>

              {perfil.caderno.lendoAtualmente.length === 0 ? (
                <p className="text-sm text-[#122D34]/60 py-4">
                  Nenhum livro marcado como em leitura no momento.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {perfil.caderno.lendoAtualmente.map((livro, idx) => (
                    <div
                      key={`${livro.bookName}-${idx}`}
                      className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4 flex gap-3.5 items-center"
                    >
                      <div className="w-14 h-20 rounded-xl overflow-hidden bg-[#D5EFED] shrink-0 flex items-center justify-center">
                        {livro.coverUrl ? (
                          <img
                            src={livro.coverUrl}
                            alt={livro.bookName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <BookOpen size={18} className="text-[#2E6F73]/60" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-sm font-extrabold text-[#122D34] truncate">
                          {livro.bookName}
                        </p>
                        {livro.author && (
                          <p className="text-xs text-[#122D34]/70 truncate">{livro.author}</p>
                        )}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-bold text-[#2E6F73]">
                            <span>Progresso</span>
                            <span>{Math.round(livro.progressPercent || 0)}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#C88196]"
                              style={{ width: `${Math.min(100, Math.round(livro.progressPercent || 0))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Últimos livros lidos */}
            <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <Sparkles size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#C88196]">Últimos Livros Lidos</h2>
                </div>
              </div>

              {perfil.caderno.ultimosLidos.length === 0 ? (
                <p className="text-sm text-[#122D34]/60 py-4">
                  Nenhum livro concluído registrado no Caderno Literário ainda.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {perfil.caderno.ultimosLidos.map((livro, idx) => (
                    <div
                      key={`${livro.bookName}-${idx}`}
                      className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4 flex gap-3 items-start"
                    >
                      <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#D5EFED] shrink-0 flex items-center justify-center">
                        {livro.coverUrl ? (
                          <img
                            src={livro.coverUrl}
                            alt={livro.bookName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <BookOpen size={16} className="text-[#2E6F73]/60" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-extrabold text-[#122D34] line-clamp-2">
                          {livro.bookName}
                        </p>
                        {livro.author && (
                          <p className="text-[11px] text-[#122D34]/65 truncate">{livro.author}</p>
                        )}
                        {livro.rating ? <HalfRating value={Number(livro.rating)} size={12} /> : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Atividades no Feed + Publicações no Blog */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 border-b border-[#122D34]/10 pb-3">
                  <MessageSquareText size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#C88196]">
                    Roda de Leitura (Caderno)
                  </h2>
                </div>

                {perfil.caderno.ultimasAtualizacoes.length === 0 ? (
                  <p className="text-sm text-[#122D34]/60 py-4">
                    Nenhuma atualização compartilhada no feed do Caderno ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {perfil.caderno.ultimasAtualizacoes.map((post) => (
                      <div
                        key={post.id}
                        className="rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#2E6F73] truncate">
                            {post.bookName}
                            {post.groupTag ? ` · ${post.groupTag}` : ""}
                          </span>
                          <span className="text-[10px] font-bold text-[#122D34]/50 shrink-0">
                            {formatData(post.createdAt)}
                          </span>
                        </div>
                        {post.rating ? <HalfRating value={Number(post.rating)} size={12} /> : null}
                        <p className="text-xs text-[#122D34]/85 line-clamp-3 whitespace-pre-line">
                          {post.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5 border-b border-[#122D34]/10 pb-3">
                  <Feather size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#C88196]">
                    Publicações no Blog
                  </h2>
                </div>

                {perfil.publicacoesBlog.length === 0 ? (
                  <p className="text-sm text-[#122D34]/60 py-4">
                    Nenhuma resenha ou dica publicada em &ldquo;A gente falou na roda&rdquo; ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {perfil.publicacoesBlog.map((dica) => (
                      <Link
                        key={dica.id}
                        href={`/a-gente-falou-na-roda/${dica.id}`}
                        className="block rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 p-4 space-y-1.5 hover:border-[#2E6F73]/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-white text-[10px] font-extrabold uppercase tracking-wider text-[#2E6F73]">
                            {dica.categoria}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C88196]">
                            <Heart size={12} /> {dica.curtidas}
                          </span>
                        </div>
                        <p className="text-sm font-extrabold text-[#122D34]">{dica.titulo}</p>
                        <p className="text-xs text-[#122D34]/75 line-clamp-2">{dica.descricao}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
