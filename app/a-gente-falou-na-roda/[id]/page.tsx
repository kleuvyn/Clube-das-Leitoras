"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, Clock, Feather, BookOpen, Coffee, Heart, Sparkles, Lightbulb,
  Sun, Moon, Music, Flower2, Leaf, Star, BookMarked, PenLine, Glasses, Bookmark
} from "lucide-react";
import DicaComments from "@/components/DicaComments";
import { normalizeDateValue } from "@/lib/utils";
import { toast } from "sonner";

const iconMap: Record<string, any> = {
  BookOpen, Coffee, Heart, Sparkles, Lightbulb,
  Sun, Moon, Music, Flower2, Leaf,
  Star, BookMarked, PenLine, Glasses, Bookmark, Feather
};

interface DicaPost {
  id: string;
  categoria: string;
  titulo: string;
  descricao: string;
  imagem?: string | null;
  textoCompleto?: string | null;
  iconName?: string;
  autoraNome?: string | null;
  curtidas?: number;
  curtiu?: boolean;
  createdAt?: string | number | Date;
}

export default function DicaPostPage() {
  const params = useParams();
  const id = String(params?.id || "");
  const [post, setPost] = useState<DicaPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [curtindo, setCurtindo] = useState(false);

  const toggleCurtida = async () => {
    if (!post || curtindo) return;
    setCurtindo(true);
    const prevCurtidas = post.curtidas ?? 0;
    const prevCurtiu = !!post.curtiu;
    setPost({
      ...post,
      curtiu: !prevCurtiu,
      curtidas: Math.max(0, prevCurtidas + (prevCurtiu ? -1 : 1)),
    });
    try {
      const res = await fetch("/api/dicas/curtir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dicaId: post.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Entre na sua conta para curtir.");
      }
      setPost((p) => (p ? { ...p, curtiu: data.curtiu, curtidas: data.curtidas } : p));
      if (data?.conchinhas?.awarded) {
        toast.success(`+${data.conchinhas.pontos} Páginas Literárias por curtir!`);
      } else if (data?.pontosRemovidos > 0) {
        toast.info(`-${data.pontosRemovidos} Páginas Literárias (curtida removida).`);
      }
    } catch (err: any) {
      setPost((p) => (p ? { ...p, curtiu: prevCurtiu, curtidas: prevCurtidas } : p));
      toast.error(err?.message || "Entre na sua conta para curtir publicações.");
    } finally {
      setCurtindo(false);
    }
  };

  useEffect(() => {
    async function carregar() {
      setLoading(true);
      try {
        const res = await fetch(`/api/dicas?id=${encodeURIComponent(id)}`);
        const data = await res.json();
        setPost(data && data.id ? data : null);
      } catch (err) {
        console.error("Erro ao carregar post:", err);
        setPost(null);
      } finally {
        setLoading(false);
      }
    }
    if (id) carregar();
  }, [id]);

  const formatData = (val?: string | number | Date) => {
    if (!val) return "";
    const d = normalizeDateValue(val);
    if (!d) return "";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-6 pb-20 px-5 md:px-10 lg:px-14 bg-[#F2FAF9] text-[#122D34] flex items-center justify-center">
        <p className="text-sm font-medium opacity-55">Carregando publicação...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen pt-6 pb-20 px-5 md:px-10 lg:px-14 bg-[#F2FAF9] text-[#122D34]">
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-[#2E6F73]/15 p-10 text-center space-y-4">
          <h1 className="text-2xl font-extrabold">Publicação não encontrada</h1>
          <p className="text-sm text-[#122D34]/70">
            Esse texto pode ter sido removido ou o endereço está incorreto.
          </p>
          <Link
            href="/a-gente-falou-na-roda"
            className="inline-flex items-center gap-2 rounded-full bg-[#2E6F73] text-white px-6 py-3 text-xs font-bold uppercase tracking-[0.2em]"
          >
            <ArrowLeft size={14} /> Voltar para A gente falou na roda
          </Link>
        </div>
      </div>
    );
  }

  const Icon = iconMap[post.iconName || ""] || BookOpen;
  const texto = post.textoCompleto?.trim() || post.descricao;
  const tempoLeitura = Math.max(1, Math.ceil(texto.split(/\s+/).length / 200));

  return (
    <div className="min-h-screen pt-6 pb-20 bg-[#F2FAF9] text-[#122D34] relative overflow-hidden">
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 1440 1600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M-120 260 C200 140 420 360 740 240 C1040 130 1260 340 1560 200 L1560 440 C1240 580 1020 360 720 470 C400 580 180 360 -120 490 Z"
          fill="#E2F3F1"
        />
      </svg>

      <div className="max-w-4xl mx-auto px-5 md:px-8 relative z-10 space-y-6">
        {/* Barra fixa de leitura: sempre visível para sair/voltar ao blog */}
        <div className="sticky top-18 lg:top-24 z-30 bg-white/95 backdrop-blur-md rounded-full border border-[#2E6F73]/20 px-4 py-2.5 shadow-md flex items-center justify-between gap-3">
          <Link
            href="/a-gente-falou-na-roda"
            className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors shrink-0"
          >
            <ArrowLeft size={14} /> Voltar ao Blog
          </Link>
          <p className="hidden sm:block text-xs font-bold text-[#122D34]/75 truncate">
            {post.titulo}
          </p>
          <button
            type="button"
            onClick={toggleCurtida}
            disabled={curtindo}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors shrink-0 ${
              post.curtiu
                ? "bg-rose-50 border-rose-300 text-rose-600"
                : "bg-[#F2FAF9] border-[#2E6F73]/20 text-[#2E6F73] hover:bg-[#D5EFED]"
            }`}
          >
            <Heart size={13} className={post.curtiu ? "fill-rose-500 text-rose-500" : ""} />
            {post.curtidas ?? 0}
          </button>
        </div>

        <article className="bg-white rounded-[2rem] border border-[#2E6F73]/15 p-6 md:p-10 lg:p-12 shadow-[0_14px_40px_rgba(46,111,115,0.06)] space-y-8">
          <div className="space-y-4 border-b border-[#122D34]/10 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#86C7C6]/45 px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#122D34]">
                <Icon size={13} className="text-[#2E6F73]" />
                {post.categoria}
              </span>
              {post.createdAt && (
                <span className="text-xs font-semibold text-[#122D34]/55">
                  {formatData(post.createdAt)}
                </span>
              )}
              <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                <Clock size={12} /> {tempoLeitura} min de leitura
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-[-0.035em] leading-[1.05] text-[#122D34]">
              {post.titulo}
            </h1>

            <p className="text-base md:text-xl font-medium text-[#2E6F73] leading-relaxed">
              {post.descricao}
            </p>

            <div className="flex items-center gap-3 pt-1">
              <span className="w-9 h-9 rounded-full bg-[#2E6F73] text-white text-sm font-bold flex items-center justify-center">
                {(post.autoraNome || "C").charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="text-xs font-bold text-[#122D34]">
                  {post.autoraNome || "Clube das Leitoras"}
                </p>
                <p className="text-[11px] text-[#122D34]/55">
                  A gente falou na roda · Blog Literário
                </p>
              </div>
            </div>
          </div>

          {post.imagem && (
            <div className="rounded-3xl overflow-hidden bg-[#E2F3F1] border border-[#2E6F73]/10 max-h-[480px]">
              <img
                src={post.imagem}
                alt={post.titulo}
                className="w-full h-full max-h-[480px] object-cover"
              />
            </div>
          )}

          <div className="space-y-5 text-base md:text-[17px] leading-[1.85] text-[#122D34]/90">
            {texto.split(/\n\n+/).map((paragrafo, i) => (
              <p key={i}>{paragrafo.trim()}</p>
            ))}
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#122D34]/10">
            <Link
              href="/a-gente-falou-na-roda"
              className="inline-flex items-center gap-2 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/20 hover:bg-[#D5EFED] text-[#2E6F73] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] transition-colors"
            >
              <ArrowLeft size={14} /> Sair da leitura · Ver todos os posts
            </Link>
            <button
              type="button"
              onClick={toggleCurtida}
              disabled={curtindo}
              className={`inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] transition-colors ${
                post.curtiu
                  ? "bg-rose-50 border-rose-300 text-rose-600"
                  : "bg-[#F2FAF9] border-[#2E6F73]/20 text-[#2E6F73] hover:bg-[#D5EFED]"
              }`}
            >
              <Heart size={15} className={post.curtiu ? "fill-rose-500 text-rose-500" : ""} />
              {post.curtiu ? "Curtido" : "Curtir"} · {post.curtidas ?? 0}
            </button>
          </div>
        </article>

        <DicaComments dicaId={post.id} />

        <div className="flex justify-center pt-2">
          <Link
            href="/a-gente-falou-na-roda"
            className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-7 py-3.5 text-xs font-bold uppercase tracking-[0.2em] transition-colors shadow-sm"
          >
            <ArrowLeft size={15} /> Voltar para A gente falou na roda
          </Link>
        </div>
      </div>
    </div>
  );
}
