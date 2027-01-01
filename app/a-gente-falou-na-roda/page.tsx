"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BookMarked, Feather, Star, Clock, MessageCircle,
  BookOpen, Coffee, Heart, Sparkles, Lightbulb,
  Sun, Moon, Music, Flower2, Leaf, PenLine, Glasses, Bookmark,
  Plus, X, Upload, Loader2, Search, Flame
} from "lucide-react";
import { toast } from 'sonner';
import { normalizeDateValue } from '@/lib/utils';
import { uploadFile } from '@/lib/upload-client';
import { carregarEncontrosMissao, nomeEncontroMissao, type EncontroMissao } from '@/lib/missoes-encontros-client';

const iconMap: Record<string, any> = {
  BookOpen, Coffee, Heart, Sparkles, Lightbulb,
  Sun, Moon, Music, Flower2, Leaf,
  Star, BookMarked, PenLine, Glasses, Bookmark, Feather
};

interface Dica {
  id: string;
  categoria: string;
  titulo: string;
  descricao: string;
  imagem?: string | null;
  iconName?: string;
  textoCompleto?: string | null;
  autoraNome?: string | null;
  curtidas?: number;
  curtiu?: boolean;
  createdAt?: string | number | Date;
}

export default function DicasPage() {
  const [dicas, setDicas] = useState<Dica[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>('Todas');
  const [categoriasPublicadas, setCategoriasPublicadas] = useState<Array<{ categoria: string | null; total: number }>>([]);
  const ultimaBusca = useRef(0);
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const [isLogged, setIsLogged] = useState(false);
  const [userName, setUserName] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [encontrosMissao, setEncontrosMissao] = useState<EncontroMissao[]>([]);
  const [encontroMissao, setEncontroMissao] = useState('');
  const [novoPost, setNovoPost] = useState({
    categoria: 'Resenha de Livro',
    titulo: '',
    descricao: '',
    textoCompleto: '',
    imagem: '',
  });
  const limit = 12;

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : null;
    };
    const email = getCookie('clube-user-email');
    const nome = getCookie('clube-user-name');
    setIsLogged(!!email);
    if (nome) setUserName(nome);
  }, []);

  const carregarDicas = async (targetPage = page) => {
    const buscaAtual = ++ultimaBusca.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(targetPage), limit: String(limit) });
      if (categoriaAtiva !== 'Todas') params.set('categoria', categoriaAtiva);
      const res = await fetch(`/api/dicas?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Erro ao carregar publicações.');
      const data = await res.json();
      if (buscaAtual !== ultimaBusca.current) return;
      setDicas(Array.isArray(data.data) ? data.data : []);
      setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });
      setCategoriasPublicadas(Array.isArray(data.categorias) ? data.categorias : []);
    } catch (err) {
      if (buscaAtual === ultimaBusca.current) {
        console.error("Erro ao carregar blog:", err);
        toast.error('Não foi possível carregar as publicações.');
      }
    } finally {
      if (buscaAtual === ultimaBusca.current) setLoading(false);
    }
  };

  useEffect(() => {
    carregarDicas(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, categoriaAtiva]);

  useEffect(() => {
    if (!modalOpen || novoPost.categoria !== 'Pós-Roda' || !isLogged) return;
    carregarEncontrosMissao().then((items) => setEncontrosMissao(items.filter((item) => item.naFila))).catch((error) => {
      console.error('[missoes] Erro ao carregar encontros:', error);
      toast.error('Não foi possível carregar os encontros para a missão.');
    });
  }, [modalOpen, novoPost.categoria, isLogged]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const url = await uploadFile(file);
      setNovoPost((prev) => ({ ...prev, imagem: url }));
      toast.success('Imagem enviada!');
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao enviar imagem.');
    } finally {
      setUploadingImg(false);
    }
  };

  const curtirPost = async (dicaId: string) => {
    if (!isLogged) {
      toast.error('Entre na sua conta para curtir as publicações das colegas.');
      return;
    }

    setDicas((prev) =>
      prev.map((d) => {
        if (d.id !== dicaId) return d;
        const jaCurtiu = !!d.curtiu;
        return {
          ...d,
          curtiu: !jaCurtiu,
          curtidas: Math.max(0, (d.curtidas ?? 0) + (jaCurtiu ? -1 : 1)),
        };
      })
    );

    try {
      const res = await fetch('/api/dicas/curtir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dicaId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erro ao curtir');
      window.dispatchEvent(new Event('missoes:atualizadas'));
      setDicas((prev) =>
        prev.map((d) =>
          d.id === dicaId ? { ...d, curtiu: data.curtiu, curtidas: data.curtidas } : d
        )
      );
      if (data?.conchinhas?.awarded) {
        toast.success(`+${data.conchinhas.pontos} Páginas Literárias por curtir!`);
      } else if (data?.pontosRemovidos > 0) {
        toast.info(`-${data.pontosRemovidos} Páginas Literárias (curtida removida).`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível registrar sua curtida.');
      carregarDicas(page);
    }
  };

  const publicarPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoPost.titulo.trim() || !novoPost.descricao.trim()) {
      return toast.error('Preencha o título e o resumo da sua resenha ou dica.');
    }
    setPublicando(true);
    try {
      const res = await fetch('/api/dicas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...novoPost,
          autoraNome: userName || undefined,
          encontroMissao: novoPost.categoria === 'Pós-Roda' ? encontroMissao || undefined : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao publicar.');
        return;
      }
      toast.success('Sua publicação entrou no blog!');
      window.dispatchEvent(new Event('missoes:atualizadas'));
      if (data?.conchinhas?.awarded) {
        toast.success(`+${data.conchinhas.pontos} Páginas Literárias pela publicação!`);
      }
      if (data.bonusMissao) {
        toast.success(`+${data.bonusMissao} Páginas Literárias pela missão!`);
      }
      if (data.avisoMissao) toast.warning(data.avisoMissao);
      setModalOpen(false);
      setEncontroMissao('');
      setNovoPost({
        categoria: 'Resenha de Livro',
        titulo: '',
        descricao: '',
        textoCompleto: '',
        imagem: '',
      });
      setPage(1);
      await carregarDicas(1);
    } catch {
      toast.error('Erro de conexão ao publicar.');
    } finally {
      setPublicando(false);
    }
  };

  const contagemPorCategoria = categoriasPublicadas.reduce<Record<string, number>>((acc, item) => {
    if (item.categoria) acc[item.categoria] = item.total;
    return acc;
  }, {});
  const categorias = ['Todas', ...Array.from(new Set([
    ...Object.keys(contagemPorCategoria),
    'Leituras do Mês',
    'Livros Favoritos',
    'Livros que não gostei',
    'Resenha do Livro do Mês',
    'Minha escolha na votação',
    'Fui ao encontro',
  ]))];

  const selecionarCategoria = (categoria: string) => {
    setPage(1);
    setCategoriaAtiva(categoria);
  };

  const termoBusca = busca.trim().toLowerCase();
  const postsFiltrados = dicas.filter((d) => {
    const matchCat = categoriaAtiva === 'Todas' || d.categoria === categoriaAtiva;
    const matchBusca =
      !termoBusca ||
      d.titulo.toLowerCase().includes(termoBusca) ||
      d.descricao.toLowerCase().includes(termoBusca) ||
      (d.autoraNome || '').toLowerCase().includes(termoBusca);
    return matchCat && matchBusca;
  });

  const postsPopulares = [...dicas]
    .sort((a, b) => (b.curtidas ?? 0) - (a.curtidas ?? 0))
    .slice(0, 3);
  const mostrarDestaques =
    page === 1 && categoriaAtiva === 'Todas' && !termoBusca && postsPopulares.length > 0;
  const postDestaque = mostrarDestaques ? postsPopulares[0] : null;
  const destaquesSecundarios = mostrarDestaques ? postsPopulares.slice(1, 3) : [];
  const postsLista = postsFiltrados;

  const formatData = (val?: string | number | Date) => {
    if (!val) return '';
    const d = normalizeDateValue(val);
    if (!d) return '';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div
      className="min-h-screen pb-16 pt-2 relative overflow-hidden"
      style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}
    >
      {/* Ondas claras no fundo */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
        viewBox="0 0 1440 2000"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M-120 340 C200 210 420 460 740 330 C1040 210 1260 440 1560 280 L1560 540 C1240 700 1020 460 720 580 C400 710 180 460 -120 600 Z"
          fill="#E2F3F1"
        />
        <path
          d="M-120 1100 C180 960 440 1220 760 1080 C1060 950 1280 1200 1560 1050 L1560 1320 C1260 1470 1040 1220 740 1350 C420 1480 180 1230 -120 1380 Z"
          fill="#EBF7F6"
        />
      </svg>

      {/* HEADER EDITORIAL */}
      <header className="w-full px-5 md:px-10 lg:px-14 pt-6 pb-12 md:pt-8 md:pb-14 mb-10 relative z-10 bg-[#86C7C6] overflow-hidden">
        <div className="pointer-events-none absolute -top-12 right-10 w-44 h-44 rounded-full bg-[#D5EFED]/70" />
        <svg
          className="pointer-events-none absolute bottom-0 left-0 w-full h-8 md:h-11"
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,26 C240,62 480,0 720,30 C960,60 1200,4 1440,34 L1440,60 L0,60 Z"
            fill="#F2FAF9"
          />
        </svg>

        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.28em] text-[#122D34]/80 border-b border-[#122D34]/15 pb-3">
            <span>BRASÍLIA · BLOG LITERÁRIO</span>
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 text-[#122D34]">
              <Feather size={12} /> Resenhas, Dicas & Conversas
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-4">
            <div className="lg:col-span-8">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[-0.04em] leading-[0.92] text-[#122D34]">
                A gente falou <span className="text-white">na roda</span>
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="bg-white rounded-2xl p-4 text-xs md:text-sm font-medium text-[#122D34]/85 shadow-sm border border-[#122D34]/10">
                Resenhas dos livros lidos, reflexões literárias e espaço aberto para você comentar suas impressões.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        {/* Barra de Blog: Busca + Filtros + Escrever */}
        <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-4 md:p-5 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#2E6F73]/60" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar resenha, livro, dica ou autora..."
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/15 text-sm text-[#122D34] placeholder:text-[#122D34]/45 outline-none focus:border-[#2E6F73]"
              />
            </div>

            {isLogged ? (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-6 py-2.5 text-[11px] font-bold uppercase tracking-[0.2em] transition-colors shadow-sm"
              >
                <Plus size={15} /> Escrever no Blog
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/25 hover:bg-[#D5EFED] text-[#2E6F73] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors"
              >
                <PenLine size={14} /> Entre para escrever no blog
              </Link>
            )}
          </div>

          {categorias.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#122D34]/8">
              {categorias.map((cat) => {
                const ativa = categoriaAtiva === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => selecionarCategoria(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-[0.16em] transition-all ${
                      ativa
                        ? 'bg-[#2E6F73] text-white shadow-sm'
                        : 'bg-[#F2FAF9] text-[#122D34]/75 hover:bg-[#D5EFED]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-20 text-center text-sm font-medium opacity-55">
            Carregando publicações do blog...
          </div>
        ) : postsFiltrados.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center text-sm text-[#122D34]/60">
            Nenhuma publicação encontrada nesta categoria ainda.
          </div>
        ) : (
          <div className="space-y-10">
            {/* Matéria de Capa do Blog */}
            {postDestaque && (
              <article className="bg-white rounded-[2rem] border border-[#2E6F73]/15 overflow-hidden shadow-[0_18px_45px_rgba(46,111,115,0.08)] grid grid-cols-1 lg:grid-cols-12">
                <Link
                  href={`/a-gente-falou-na-roda/${postDestaque.id}`}
                  className="lg:col-span-5 bg-[#E2F3F1] min-h-[260px] lg:min-h-[380px] relative overflow-hidden group block"
                >
                  {postDestaque.imagem ? (
                    <img
                      src={postDestaque.imagem}
                      alt={postDestaque.titulo}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center gap-3 bg-[#D5EFED]">
                      {React.createElement(iconMap[postDestaque.iconName || ''] || BookOpen, {
                        size: 46,
                        className: 'text-[#2E6F73]',
                      })}
                      <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">
                        Edição em Destaque
                      </span>
                    </div>
                  )}
                  <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.22em]">
                    <Flame size={12} className="text-[#86C7C6]" /> Destaque #1 · Mais Curtido
                  </span>
                </Link>

                <div className="lg:col-span-7 p-6 md:p-10 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="px-3.5 py-1 rounded-full bg-[#86C7C6]/45 text-[#122D34] text-[10px] font-bold uppercase tracking-[0.2em]">
                        {postDestaque.categoria}
                      </span>
                      {postDestaque.createdAt && (
                        <span className="text-xs font-semibold text-[#122D34]/50">
                          {formatData(postDestaque.createdAt)}
                        </span>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#2E6F73]">
                        <Clock size={12} />{' '}
                        {Math.max(
                          1,
                          Math.ceil((postDestaque.textoCompleto || postDestaque.descricao).split(/\s+/).length / 200)
                        )}{' '}
                        min de leitura
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#122D34]">
                      <Link href={`/a-gente-falou-na-roda/${postDestaque.id}`} className="hover:text-[#2E6F73] transition-colors">
                        {postDestaque.titulo}
                      </Link>
                    </h2>

                    {postDestaque.autoraNome && (
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-[#2E6F73] text-white text-xs font-bold flex items-center justify-center">
                          {postDestaque.autoraNome.charAt(0).toUpperCase()}
                        </span>
                        <span className="text-xs font-bold text-[#2E6F73]">
                          Por {postDestaque.autoraNome}
                        </span>
                      </div>
                    )}

                    <p className="text-sm md:text-base text-[#122D34]/80 leading-relaxed line-clamp-4">
                      {postDestaque.descricao}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#122D34]/10 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/a-gente-falou-na-roda/${postDestaque.id}`}
                      className="inline-flex items-center gap-2.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.22em] transition-colors"
                    >
                      Ler artigo completo <ArrowRight size={14} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => curtirPost(postDestaque.id)}
                      className={`inline-flex items-center gap-2 rounded-full border px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors ${
                        postDestaque.curtiu
                          ? 'bg-rose-50 border-rose-300 text-rose-600'
                          : 'bg-[#F2FAF9] border-[#2E6F73]/20 text-[#2E6F73] hover:bg-[#D5EFED]'
                      }`}
                    >
                      <Heart size={14} className={postDestaque.curtiu ? 'fill-rose-500 text-rose-500' : ''} />
                      {postDestaque.curtidas ?? 0}
                    </button>
                    <Link
                      href={`/a-gente-falou-na-roda/${postDestaque.id}#comentarios`}
                      className="inline-flex items-center gap-2 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/20 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
                    >
                      <MessageCircle size={14} /> Comentar
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {/* 2º e 3º Mais Curtidos em Destaque */}
            {destaquesSecundarios.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {destaquesSecundarios.map((destaque, idx) => {
                  const Icon = iconMap[destaque.iconName || ''] || BookOpen;
                  const posicao = idx + 2;
                  return (
                    <article
                      key={destaque.id}
                      className="group bg-white rounded-3xl border border-[#2E6F73]/15 overflow-hidden shadow-[0_14px_34px_rgba(46,111,115,0.07)] flex flex-col sm:flex-row"
                    >
                      <Link
                        href={`/a-gente-falou-na-roda/${destaque.id}`}
                        className="sm:w-44 bg-[#E2F3F1] min-h-[160px] relative overflow-hidden shrink-0 block"
                      >
                        {destaque.imagem ? (
                          <img
                            src={destaque.imagem}
                            alt={destaque.titulo}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#D5EFED]">
                            <Icon size={32} className="text-[#2E6F73]" />
                          </div>
                        )}
                        <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#122D34] text-white text-[9px] font-bold uppercase tracking-[0.18em]">
                          <Flame size={10} className="text-[#86C7C6]" /> #{posicao} Mais Curtido
                        </span>
                      </Link>
                      <div className="p-5 flex flex-col justify-between gap-3 flex-1 min-w-0">
                        <div className="space-y-2">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F2FAF9] text-[#2E6F73] text-[10px] font-bold uppercase tracking-[0.18em]">
                            {destaque.categoria}
                          </span>
                          <h3 className="text-lg font-extrabold leading-snug text-[#122D34] group-hover:text-[#2E6F73] transition-colors line-clamp-2">
                            <Link href={`/a-gente-falou-na-roda/${destaque.id}`}>
                              {destaque.titulo}
                            </Link>
                          </h3>
                          {destaque.autoraNome && (
                            <p className="text-xs font-semibold text-[#2E6F73]">
                              Por {destaque.autoraNome}
                            </p>
                          )}
                        </div>
                        <div className="pt-2.5 border-t border-[#122D34]/10 flex items-center justify-between gap-2">
                          <Link
                            href={`/a-gente-falou-na-roda/${destaque.id}`}
                            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73] hover:gap-2.5 transition-all"
                          >
                            Ler artigo <ArrowRight size={12} />
                          </Link>
                          <button
                            type="button"
                            onClick={() => curtirPost(destaque.id)}
                            className={`inline-flex items-center gap-1 text-xs font-bold transition-colors ${
                              destaque.curtiu ? 'text-rose-500' : 'text-[#122D34]/60 hover:text-rose-500'
                            }`}
                          >
                            <Heart size={13} className={destaque.curtiu ? 'fill-rose-500 text-rose-500' : ''} />
                            {destaque.curtidas ?? 0}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Feed do Blog + Barra Lateral Editorial */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Coluna Principal: Artigos do Blog */}
              <div className="lg:col-span-8 space-y-6">
                <div className="flex items-center justify-between border-b border-[#2E6F73]/15 pb-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2E6F73]">
                    {categoriaAtiva === 'Todas' ? 'Últimas Publicações' : `Categoria: ${categoriaAtiva}`}
                  </h3>
                  <span className="text-xs font-semibold text-[#122D34]/50">
                    {postsLista.length} {postsLista.length === 1 ? 'artigo' : 'artigos'}
                  </span>
                </div>

                {postsLista.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-10 text-center text-sm text-[#122D34]/60">
                    Nenhum outro artigo encontrado com os filtros atuais.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {postsLista.map((item) => {
                      const Icon = iconMap[item.iconName || ''] || Lightbulb;
                      const textoBase = item.textoCompleto || item.descricao;
                      const tempoLeitura = Math.max(1, Math.ceil(textoBase.split(/\s+/).length / 200));

                      return (
                        <article
                          key={item.id}
                          className="group bg-white border border-[#2E6F73]/15 rounded-3xl overflow-hidden hover:shadow-[0_14px_34px_rgba(46,111,115,0.10)] transition-all grid grid-cols-1 sm:grid-cols-12"
                        >
                          <Link
                            href={`/a-gente-falou-na-roda/${item.id}`}
                            className="sm:col-span-4 bg-[#E2F3F1] min-h-[190px] overflow-hidden block"
                          >
                            {item.imagem ? (
                              <img
                                src={item.imagem}
                                alt={item.titulo}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#D5EFED]/80 flex flex-col items-center justify-center p-6 gap-2">
                                <span className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-[#2E6F73] shadow-sm">
                                  <Icon size={22} />
                                </span>
                              </div>
                            )}
                          </Link>

                          <div className="sm:col-span-8 p-6 flex flex-col justify-between gap-3">
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full bg-[#F2FAF9] text-[#2E6F73]">
                                  {item.categoria}
                                </span>
                                {item.createdAt && (
                                  <span className="text-[11px] font-semibold text-[#122D34]/45">
                                    {formatData(item.createdAt)}
                                  </span>
                                )}
                                <span className="ml-auto text-[10px] font-bold uppercase tracking-[0.16em] text-[#2E6F73] flex items-center gap-1">
                                  <Clock size={11} /> {tempoLeitura} min
                                </span>
                              </div>

                              <h3 className="text-xl font-extrabold leading-snug text-[#122D34] group-hover:text-[#2E6F73] transition-colors">
                                <Link href={`/a-gente-falou-na-roda/${item.id}`}>{item.titulo}</Link>
                              </h3>

                              {item.autoraNome && (
                                <p className="text-xs font-semibold text-[#2E6F73]">
                                  Por {item.autoraNome}
                                </p>
                              )}

                              <p className="text-sm leading-relaxed text-[#122D34]/75 line-clamp-2">
                                {item.descricao}
                              </p>
                            </div>

                            <div className="pt-3 border-t border-[#122D34]/10 flex items-center justify-between gap-2">
                              <Link
                                href={`/a-gente-falou-na-roda/${item.id}`}
                                className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:gap-3 transition-all"
                              >
                                Ler artigo <ArrowRight size={13} />
                              </Link>
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => curtirPost(item.id)}
                                  className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
                                    item.curtiu ? 'text-rose-500' : 'text-[#122D34]/60 hover:text-rose-500'
                                  }`}
                                  title="Curtir publicação"
                                >
                                  <Heart size={14} className={item.curtiu ? 'fill-rose-500 text-rose-500' : ''} />
                                  {item.curtidas ?? 0}
                                </button>
                                <Link
                                  href={`/a-gente-falou-na-roda/${item.id}#comentarios`}
                                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#122D34]/60 hover:text-[#2E6F73]"
                                >
                                  <MessageCircle size={13} /> Comentar
                                </Link>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Coluna Lateral: Sidebar do Blog */}
              <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-28">
                {/* Mais Curtidos */}
                <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                    <Flame size={15} /> Mais Curtidos na Roda
                  </div>
                  <div className="divide-y divide-[#122D34]/8">
                    {postsPopulares.map((pop, idx) => (
                      <Link
                        key={pop.id}
                        href={`/a-gente-falou-na-roda/${pop.id}`}
                        className="py-3 first:pt-1 last:pb-1 flex items-start gap-3 group"
                      >
                        <span className="text-lg font-extrabold text-[#86C7C6] leading-none mt-0.5">
                          0{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#122D34] group-hover:text-[#2E6F73] transition-colors line-clamp-2">
                            {pop.titulo}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-[11px] font-semibold text-[#122D34]/50">
                            <span>{pop.categoria}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-rose-500">
                              <Heart size={11} className="fill-rose-500" /> {pop.curtidas ?? 0}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Callout Escreva no Blog */}
                <div className="bg-[#122D34] text-white rounded-3xl p-6 space-y-3 shadow-sm">
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#86C7C6]">
                    +30 Páginas Literárias
                  </span>
                  <h4 className="text-xl font-extrabold leading-tight">
                    Quer compartilhar sua resenha com o clube?
                  </h4>
                  <p className="text-xs text-white/75 leading-relaxed">
                    Publique suas impressões sobre o livro do mês, indique leituras e receba curtidas e comentários das colegas.
                  </p>
                  {isLogged ? (
                    <button
                      type="button"
                      onClick={() => setModalOpen(true)}
                      className="w-full py-3 rounded-full bg-[#86C7C6] text-[#122D34] text-[11px] font-extrabold uppercase tracking-[0.2em] hover:bg-white transition-colors"
                    >
                      Escrever Agora
                    </button>
                  ) : (
                    <Link
                      href="/login"
                      className="block text-center w-full py-3 rounded-full bg-[#86C7C6] text-[#122D34] text-[11px] font-extrabold uppercase tracking-[0.2em] hover:bg-white transition-colors"
                    >
                      Fazer Login
                    </Link>
                  )}
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* Paginação */}
        {!loading && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-4 pt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35 disabled:cursor-not-allowed"
            >
              ← Anterior
            </button>
            <span className="text-xs font-bold text-[#122D34]/65">
              Página {page} de {pagination.pages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!pagination.hasMore}
              className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35 disabled:cursor-not-allowed"
            >
              Próxima →
            </button>
          </div>
        )}
      </main>

      {/* MODAL PARA ESCREVER RESENHA OU DICA */}
      {modalOpen && (
        <div className="fixed inset-0 z-[1000000] flex items-start md:items-center justify-center p-4 pt-20 overflow-y-auto">
          <div
            className="absolute inset-0 bg-[#122D34]/60 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#2E6F73]/20 p-6 md:p-8 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                  A gente falou na roda
                </span>
                <h2 className="text-2xl font-extrabold text-[#122D34]">
                  Escrever Resenha ou Dica
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full hover:bg-[#F2FAF9] text-[#122D34]"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={publicarPost} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                    Categoria
                  </label>
                  <select
                    value={novoPost.categoria}
                    onChange={(e) => setNovoPost((p) => ({ ...p, categoria: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-sm text-[#122D34] outline-none"
                  >
                    <option value="Resenha de Livro">Resenha de Livro</option>
                    <option value="Livro do Mês">Livro do Mês</option>
                    <option value="Resenha do Livro do Mês">Resenha do Livro do Mês</option>
                    <option value="Minha escolha na votação">Minha escolha na votação</option>
                    <option value="Leituras do Mês">Leituras do Mês</option>
                    <option value="Livros Favoritos">Livros Favoritos</option>
                    <option value="Livros que não gostei">Livros que não gostei</option>
                    <option value="Dica de Leitura">Dica de Leitura</option>
                    <option value="Indicação">Indicação</option>
                    <option value="Reflexão">Reflexão</option>
                    <option value="Trechos Marcantes">Trechos Marcantes</option>
                    <option value="Pós-Roda">Pós-Roda</option>
                    <option value="Fui ao encontro">Fui ao encontro</option>
                    <option value="Bastidores da Leitura">Bastidores da Leitura</option>
                    <option value="Clube & Afetos">Clube & Afetos</option>
                    <option value="Autoras e Escritoras">Autoras e Escritoras</option>
                    <option value="Poesia">Poesia</option>
                    <option value="Clássicos">Clássicos</option>
                    <option value="Literatura Brasileira">Literatura Brasileira</option>
                    <option value="Fantasia e Ficção">Fantasia e Ficção</option>
                    <option value="Romance">Romance</option>
                    <option value="Suspense e Mistério">Suspense e Mistério</option>
                    <option value="Não Ficção">Não Ficção</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>

                {novoPost.categoria === 'Pós-Roda' && (
                  <div className="space-y-1">
                    <label htmlFor="post-encontro-missao" className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">Vincular ao encontro (opcional)</label>
                    <select id="post-encontro-missao" value={encontroMissao} onChange={(event) => setEncontroMissao(event.target.value)} className="w-full px-4 py-2.5 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-sm">
                      <option value="">Não vincular encontro</option>
                      {encontrosMissao.map((encontro) => <option key={encontro.chave} value={encontro.chave}>{nomeEncontroMissao(encontro)}</option>)}
                    </select>
                    <p className="text-xs text-[#122D34]/70">Para ganhar o bônus, escolha um encontro ao entrar na fila da roda e selecione o mesmo encontro aqui.</p>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                    Capa / Imagem (opcional)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-xs font-bold text-[#122D34] hover:bg-[#D5EFED] cursor-pointer">
                      {uploadingImg ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                      {uploadingImg ? 'Enviando...' : novoPost.imagem ? 'Trocar capa' : 'Enviar capa'}
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                    {novoPost.imagem && (
                      <button
                        type="button"
                        onClick={() => setNovoPost((p) => ({ ...p, imagem: '' }))}
                        className="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100"
                        title="Remover imagem"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  {novoPost.imagem && (
                    <div className="mt-2 rounded-xl overflow-hidden border border-[#2E6F73]/20 bg-[#F2FAF9] p-1.5">
                      <img src={novoPost.imagem} alt="Prévia da capa" className="w-full h-32 object-cover rounded-lg" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                  Título *
                </label>
                <input
                  type="text"
                  value={novoPost.titulo}
                  onChange={(e) => setNovoPost((p) => ({ ...p, titulo: e.target.value }))}
                  placeholder="Ex: Minhas impressões sobre o livro do mês..."
                  className="w-full px-4 py-3 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                  Resumo curto *
                </label>
                <textarea
                  rows={2}
                  value={novoPost.descricao}
                  onChange={(e) => setNovoPost((p) => ({ ...p, descricao: e.target.value }))}
                  placeholder="Uma breve introdução para aparecer no card do blog..."
                  className="w-full px-4 py-3 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-sm text-[#122D34] outline-none resize-none focus:border-[#2E6F73]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                  Resenha ou texto completo
                </label>
                <textarea
                  rows={6}
                  value={novoPost.textoCompleto}
                  onChange={(e) => setNovoPost((p) => ({ ...p, textoCompleto: e.target.value }))}
                  placeholder="Escreva aqui sua resenha completa ou dica de leitura..."
                  className="w-full px-4 py-3 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/20 text-sm text-[#122D34] outline-none resize-y focus:border-[#2E6F73]"
                />
              </div>

              <button
                type="submit"
                disabled={publicando}
                className="w-full py-3.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white font-bold uppercase text-[11px] tracking-[0.22em] transition-colors disabled:opacity-50"
              >
                {publicando ? 'Publicando...' : 'Publicar no Blog'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
