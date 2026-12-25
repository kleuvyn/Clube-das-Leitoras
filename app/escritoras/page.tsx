"use client";

import React, { useEffect, useRef, useState } from 'react';
import { 
  Instagram, BookOpen, ShoppingCart, Globe, Quote, Feather, 
  Star, ArrowLeft, X, CheckCircle2, PencilLine, Heart 
} from "lucide-react";
import { uploadFile } from '@/lib/upload-client';
import { AquaHeader } from '@/components/AquaHeader';

// Definições de Estilo Editorial do Clube
const rosaPrincipal = "#C47E8A";
const marromTerra = "#4A3F35";
const papelCor = "#FDFCFB";
const bgStyle = { 
  backgroundColor: papelCor,
  backgroundImage: `url('https://www.transparenttextures.com/patterns/fabric-of-squares.png')` 
};

interface Escritora {
  id: string;
  nome: string;
  livroTitulo: string;
  genero?: string | null;
  sinopse?: string | null;
  instagram?: string | null;
  linkCompra?: string | null;
  capaUrl?: string | null;
  site?: string | null;
  bio?: string | null;
}

export default function EscritorasPage() {
  const [escritoras, setEscritoras] = useState<Escritora[]>([]);
  const [loading, setLoading] = useState(true);
  const [ativa, setAtiva] = useState<Escritora | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const limit = 12;

  // Estados do Modal de Cadastro Completo
  const [modalOpen, setModalOpen] = useState(false);
  const [solNome, setSolNome] = useState('');
  const [solEmail, setSolEmail] = useState('');
  const [solTelefone, setSolTelefone] = useState('');
  const [solTitulo, setSolTitulo] = useState('');
  const [solCapaUrl, setSolCapaUrl] = useState('');
  const [solUploadingCapa, setSolUploadingCapa] = useState(false);
  const solCapaInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (modalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }

    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [modalOpen]);
  const [solGenero, setSolGenero] = useState('');
  const [solInstagram, setSolInstagram] = useState('');
  const [solLinkCompra, setSolLinkCompra] = useState('');
  const [solSite, setSolSite] = useState('');
  const [solSinopse, setSolSinopse] = useState('');
  const [solBio, setSolBio] = useState('');
  const [solEnviando, setSolEnviando] = useState(false);
  const [solEnviado, setSolEnviado] = useState(false);
  const [destaqueIdx, setDestaqueIdx] = useState(0);

  useEffect(() => {
    if (escritoras.length <= 1 || ativa) return;
    const timer = window.setInterval(() => {
      setDestaqueIdx((prev) => (prev + 1) % escritoras.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [escritoras.length, ativa]);

  useEffect(() => {
    async function carregar() {
      setLoading(true);
      try {
        const res = await fetch(`/api/escritoras?page=${page}&limit=${limit}`);
        const data = await res.json();
        const sorted = Array.isArray(data.data)
          ? [...data.data].sort((a, b) => (a.livroTitulo || '').localeCompare(b.livroTitulo || '', 'pt', { sensitivity: 'base' }))
          : [];
        setEscritoras(sorted);
        setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });
      } catch (err) {
        console.error("Erro ao carregar escritoras:", err);
      } finally {
        setLoading(false);
      }
    }
    carregar();
  }, [page]);

  const enviarSolicitacaoEscritora = async () => {
    const nomeVal = solNome.trim();
    const emailVal = solEmail.trim();
    const telefoneVal = solTelefone.trim();
    const tituloVal = solTitulo.trim();

    if (!nomeVal || !emailVal || !telefoneVal || !tituloVal) {
      alert('Por favor, preencha seu nome, e-mail, telefone e o título do livro.');
      return;
    }

    setSolEnviando(true);
    try {
      const res = await fetch('/api/solicitacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'escritora',
          nome: nomeVal,
          email: emailVal,
          telefone: telefoneVal,
          livroTitulo: tituloVal,
          genero: solGenero,
          instagram: solInstagram,
          linkCompra: solLinkCompra,
          site: solSite,
          sinopse: solSinopse,
          bio: solBio,
          capaUrl: solCapaUrl || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = data?.error || 'Erro ao enviar sua obra. Tente novamente em instantes.';
        alert(message);
        return;
      }
      setSolEnviado(true);
      
      // Limpar campos após sucesso
      setSolNome(''); setSolEmail(''); setSolTelefone(''); setSolTitulo(''); setSolGenero(''); setSolSinopse(''); 
      setSolInstagram(''); setSolLinkCompra(''); setSolSite(''); setSolBio(''); setSolCapaUrl('');
      
      setTimeout(() => { setSolEnviado(false); setModalOpen(false); }, 3000);
    } catch (err) {
      console.error('[escritoras] erro ao enviar solicitação:', err);
      alert('Erro ao enviar sua obra. Tente novamente em instantes.');
    } finally {
      setSolEnviando(false);
    }
  };

  /* ─── VISTA DETALHE (Quando clica em um livro) ─── */
  if (ativa) {
    return (
      <div className="min-h-screen pb-24 pt-20 lg:pt-24 relative animate-in fade-in duration-500" style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}>
        <div className="w-full px-5 md:px-10 lg:px-14 pb-6 relative z-10">
          <button
            onClick={() => setAtiva(null)}
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2E6F73]/20 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] hover:bg-[#D5EFED] transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} /> 
            Voltar ao Palco Literário
          </button>
        </div>

        <main className="w-full px-5 md:px-10 lg:px-14 relative z-10">
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            
            <aside className="hidden lg:block lg:col-span-3 bg-white rounded-3xl border border-[#2E6F73]/15 p-5 sticky top-24 space-y-3 shadow-sm">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] border-b border-[#122D34]/10 pb-2.5">
                Outras Obras no Palco
              </p>
              <div className="space-y-1.5 max-h-[65vh] overflow-y-auto pr-1">
                {escritoras.map(e => (
                  <button
                    key={e.id}
                    onClick={() => { setAtiva(e); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl transition-all ${
                      ativa.id === e.id
                        ? 'bg-[#86C7C6]/45 border border-[#2E6F73]/25'
                        : 'hover:bg-[#F2FAF9] border border-transparent'
                    }`}
                  >
                    <span className="text-xs font-extrabold block text-[#122D34] leading-snug">
                      {e.livroTitulo}
                    </span>
                    <span className="text-[10px] font-medium text-[#2E6F73]">por {e.nome}</span>
                  </button>
                ))}
              </div>
            </aside>

            <article className="lg:col-span-9 bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-10 shadow-[0_14px_40px_rgba(46,111,115,0.06)] space-y-8">
              <div className="space-y-3 border-b border-[#122D34]/10 pb-6">
                <span className="inline-block text-[10px] font-bold uppercase tracking-[0.22em] px-3.5 py-1.5 rounded-full bg-[#86C7C6] text-[#122D34]">
                  {ativa.genero || "Literatura"}
                </span>
                <h2 className="text-3xl md:text-4xl lg:text-5xl text-[#122D34] font-extrabold tracking-tight leading-tight">
                  {ativa.livroTitulo}
                </h2>
                <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                  por {ativa.nome}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                {ativa.capaUrl && (
                  <div className="md:col-span-4">
                    <div className="p-3.5 bg-[#E2F3F1] rounded-2xl max-w-[16rem] mx-auto md:mx-0">
                      <img src={ativa.capaUrl} alt={ativa.livroTitulo} className="w-full aspect-3/4 rounded-xl object-cover shadow-md" />
                    </div>
                  </div>
                )}

                <div className={ativa.capaUrl ? "md:col-span-8 space-y-6" : "md:col-span-12 space-y-6"}>
                  {ativa.sinopse && (
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">Sobre a Obra</h4>
                      <p className="text-sm md:text-base leading-relaxed text-[#122D34]/90">{ativa.sinopse}</p>
                    </div>
                  )}

                  {ativa.bio && (
                    <div className="relative p-6 rounded-2xl bg-[#F7F1E6]/85 border-l-4 border-[#2E6F73] space-y-2">
                      <h4 className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">Sobre a Autora</h4>
                      <p className="text-sm md:text-base leading-relaxed text-[#122D34]/90">
                        {ativa.bio}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-5 p-6 bg-[#F2FAF9] border border-[#2E6F73]/15 rounded-2xl">
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73] block mb-1">Autoria</span>
                  <p className="flex items-center gap-2 font-extrabold text-lg text-[#122D34]"><Feather size={16} className="text-[#2E6F73]" /> {ativa.nome}</p>
                  {ativa.instagram && (
                    <a href={`https://instagram.com/${ativa.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2E6F73] hover:underline mt-1">
                      <Instagram size={13} /> @{ativa.instagram.replace('@', '')}
                    </a>
                  )}
                </div>
                
                {ativa.linkCompra && (
                  <a
                    href={ativa.linkCompra}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-[0.22em] transition-colors"
                  >
                    <ShoppingCart size={15} /> Adquirir Obra
                  </a>
                )}
              </div>
            </article>

          </div>
        </main>
      </div>
    );
  }

  /* ─── VISTA LISTA PRINCIPAL ─── */
  return (
    <div className="min-h-screen pb-20 pt-18 lg:pt-20 relative overflow-hidden" style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}>
      <AquaHeader
        eyebrow="BRASÍLIA · PALCO LITERÁRIO DO CLUBE"
        badge="Autoras da Nossa Comunidade"
        title="Escritoras"
        highlight="do Clube"
        description="Um palco especial para as leitoras e autoras que participam do clube e transformam sentimentos em literatura."
        meta={`${escritoras.length} obras em cartaz`}
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 opacity-50">
            <div className="w-8 h-8 border-2 border-t-transparent border-[#2E6F73] rounded-full animate-spin" />
            <p className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">Abrindo as cortinas do palco...</p>
          </div>
        ) : escritoras.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center text-sm text-[#122D34]/60">
            Nenhuma escritora cadastrada no palco ainda.
          </div>
        ) : (
          <>
            {/* PALCO PRINCIPAL EM DESTAQUE (ROTATIVO) */}
            {escritoras.length > 0 && (() => {
              const destaque = escritoras[destaqueIdx % escritoras.length];
              return (
              <section
                onClick={() => setAtiva(destaque)}
                className="group cursor-pointer relative overflow-hidden rounded-[2rem] bg-white border border-[#2E6F73]/20 shadow-[0_20px_50px_rgba(46,111,115,0.09)]"
              >
                <div className="bg-[#86C7C6] px-6 md:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#122D34]/10">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.26em] text-[#122D34]">
                    ★ Em Cartaz no Palco Literário
                  </span>
                  <div className="flex items-center gap-3">
                    {escritoras.length > 1 && (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {escritoras.map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setDestaqueIdx(i)}
                            aria-label={`Ver obra ${i + 1}`}
                            className={`h-2 rounded-full transition-all ${
                              i === destaqueIdx % escritoras.length
                                ? "w-5 bg-[#122D34]"
                                : "w-2 bg-white/75 hover:bg-white"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    <span className="px-3 py-1 rounded-full bg-white text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                      {destaque.genero || "Literatura"}
                    </span>
                  </div>
                </div>

                <div className="p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
                  <div className="pointer-events-none absolute -bottom-10 -right-10 w-44 h-44 rounded-full bg-[#D5EFED]/60" />

                  <div className="lg:col-span-4 flex justify-center relative z-10">
                    <div className="p-3.5 bg-[#E2F3F1] rounded-3xl w-full max-w-[16rem]">
                      <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-white shadow-md">
                        {destaque.capaUrl ? (
                          <img
                            src={destaque.capaUrl}
                            alt={destaque.livroTitulo}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <BookOpen size={40} className="text-[#2E6F73]/30" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 space-y-4 relative z-10">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                      Obra de {destaque.nome}
                    </p>
                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-[#122D34]">
                      {destaque.livroTitulo}
                    </h2>
                    {(destaque.sinopse || destaque.bio) && (
                      <p className="text-sm md:text-base text-[#122D34]/80 leading-relaxed line-clamp-4 max-w-3xl">
                        {destaque.sinopse || destaque.bio}
                      </p>
                    )}
                    <div className="pt-2">
                      <span className="inline-flex items-center gap-2.5 rounded-full bg-[#122D34] group-hover:bg-[#2E6F73] text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.22em] transition-colors">
                        <Feather size={13} /> Conhecer Autora e Obra
                      </span>
                    </div>
                  </div>
                </div>
              </section>
              );
            })()}

            {/* ACERVO DO PALCO */}
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-3">
                <h3 className="text-xl md:text-2xl font-extrabold tracking-tight text-[#122D34]">
                  Todas as Escritoras no Palco
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                  {escritoras.length} obras
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {escritoras.map((item, idx) => (
                  <div key={item.id} className="group cursor-pointer" onClick={() => setAtiva(item)}>
                    <div className="bg-white rounded-3xl p-5 border border-[#2E6F73]/15 shadow-sm hover:shadow-[0_14px_34px_rgba(46,111,115,0.12)] hover:-translate-y-1 transition-all flex flex-col h-full">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] font-extrabold text-[#2E6F73]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] font-bold uppercase tracking-[0.18em] px-2.5 py-0.5 rounded-full bg-[#F2FAF9] text-[#2E6F73]">
                          {item.genero || "Literatura"}
                        </span>
                      </div>

                      <div className="relative aspect-[3/4] w-full mb-4 rounded-2xl overflow-hidden bg-[#E2F3F1]">
                        {item.capaUrl ? (
                          <img
                            src={item.capaUrl}
                            alt={item.livroTitulo}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <BookOpen size={36} className="text-[#2E6F73]/30" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-[#122D34]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="text-white text-[10px] font-bold uppercase tracking-[0.2em] border border-white/60 px-5 py-2.5 rounded-full backdrop-blur-sm">
                            Conhecer Obra
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1 mt-auto">
                        <h3 className="text-base md:text-lg font-extrabold leading-snug text-[#122D34] line-clamp-2">
                          {item.livroTitulo}
                        </h3>
                        <p className="text-xs font-bold text-[#2E6F73]">por {item.nome}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Paginação */}
        {!loading && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-4 my-10">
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

        {/* ─── CALL TO ACTION (CONVITE) ─── */}
        <section className="mt-16 bg-[#86C7C6]/35 border border-[#2E6F73]/20 p-8 md:p-14 text-center rounded-3xl relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/40" />

          <div className="max-w-2xl mx-auto space-y-6 relative z-10">
            <Star className="mx-auto text-[#2E6F73]" size={24} />
            
            <div className="space-y-3">
              <h2 className="text-3xl md:text-4xl font-extrabold text-[#122D34] leading-tight tracking-tight">
                Você também{" "}
                <span className="text-[#2E6F73]">escreve?</span>
              </h2>
              
              <p className="text-[#122D34]/80 text-sm md:text-base leading-relaxed max-w-lg mx-auto">
                Se você faz parte do clube e já publicou ou está escrevendo um livro,
                queremos divulgar sua obra aqui. Venha compartilhar sua história com a gente!
              </p>
            </div>

            <button
              onClick={() => setModalOpen(true)}
              className="group inline-flex items-center gap-3 bg-[#122D34] text-white px-9 py-4 rounded-full font-bold uppercase text-[10px] tracking-[0.24em] hover:bg-[#2E6F73] transition-all"
            >
              <Feather size={14} className="group-hover:rotate-12 transition-transform" /> 
              Quero fazer parte do acervo
            </button>
          </div>
        </section>
      </main>

      {/* ─── MODAL DE CADASTRO REFINADO ─── */}
      {modalOpen && (
        <div className="fixed inset-0 z-[1000000] flex items-start md:items-center justify-center p-4 pt-32 md:pt-20 overflow-y-auto">
          <div className="absolute inset-0 bg-[#122D34]/60 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          
          <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[95vh] border border-[#2E6F73]/20">
            <button onClick={() => setModalOpen(false)} className="absolute right-6 top-6 p-2 hover:bg-[#F2FAF9] rounded-full transition-colors z-10 text-[#122D34]">
              <X size={20} />
            </button>

            <div className="grid md:grid-cols-5 h-full min-h-0">
              <div className="hidden md:flex md:col-span-2 bg-[#86C7C6] p-8 pt-12 flex-col justify-between relative overflow-hidden">
                <div className="pointer-events-none absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-white/30" />
                <div className="space-y-5 relative z-10">
                  <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-[#2E6F73]">
                     <Heart size={22} />
                  </div>
                  <h3 className="text-3xl font-extrabold leading-tight text-[#122D34]">Nova <br/><span className="text-white">Escritora</span></h3>
                  <p className="text-[11px] text-[#122D34]/80 leading-relaxed uppercase tracking-[0.18em] font-bold">Cada página conta uma história, cada autora fortalece nosso clube.</p>
                </div>
                <div className="text-[10px] uppercase tracking-[0.24em] font-bold text-[#122D34]/70 relative z-10">Palco Literário</div>
              </div>

              <div className="md:col-span-3 p-6 md:p-10 flex flex-col min-h-0 relative">
                <div className="sticky top-0 left-0 right-0 z-20 bg-white pt-2 pb-4 border-b border-[#122D34]/10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-extrabold text-[#122D34]">Nova Escritora</h3>
                    <button onClick={() => setModalOpen(false)} className="p-2 md:hidden">
                      <X size={20} />
                    </button>
                  </div>
                </div>

                {solEnviado ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-20">
                    <CheckCircle2 size={48} className="text-green-500 animate-bounce" />
                    <h4 className="text-2xl font-serif italic">Manuscrito Recebido!</h4>
                    <p className="text-sm text-slate-500">Obrigada por confiar sua história ao clube.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-6 flex-1 overflow-y-auto pr-2 pb-28 min-h-0">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Nome da Escritora</label>
                        <input type="text" value={solNome} onChange={e => setSolNome(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Telefone</label>
                        <input type="tel" value={solTelefone} onChange={e => setSolTelefone(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" placeholder="(61) 99999-9999" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">E-mail</label>
                        <input type="email" value={solEmail} onChange={e => setSolEmail(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" placeholder="nome@exemplo.com" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Título do Livro</label>
                        <input type="text" value={solTitulo} onChange={e => setSolTitulo(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Gênero Literário</label>
                        <input type="text" value={solGenero} onChange={e => setSolGenero(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" placeholder="Poesia, Romance..." />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Instagram</label>
                        <input type="text" placeholder="@" value={solInstagram} onChange={e => setSolInstagram(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Link de Compra</label>
                        <input type="text" value={solLinkCompra} onChange={e => setSolLinkCompra(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors text-xs" placeholder="Amazon, Editora..." />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Site / Blog</label>
                        <input type="text" value={solSite} onChange={e => setSolSite(e.target.value)} className="w-full bg-transparent border-b border-black/10 py-2 focus:border-[#C47E8A] outline-none transition-colors text-xs" />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Capa do Livro</label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => solCapaInputRef.current?.click()}
                          disabled={solUploadingCapa}
                          className="inline-flex items-center justify-center rounded-2xl border border-black/10 bg-white px-4 py-3 text-xs font-semibold transition-all hover:border-[#C47E8A] disabled:cursor-wait disabled:opacity-50"
                        >
                          {solUploadingCapa ? 'Carregando...' : 'Enviar capa'}
                        </button>
                        {solCapaUrl && (
                          <span className="text-[10px] text-slate-500 line-clamp-1">Capa pronta</span>
                        )}
                      </div>
                      <input
                        type="file"
                        ref={solCapaInputRef}
                        className="hidden"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setSolUploadingCapa(true);
                          try {
                            const url = await uploadFile(file);
                            setSolCapaUrl(url);
                          } catch (err: any) {
                            alert(err?.message || 'Erro ao enviar capa.');
                          } finally {
                            setSolUploadingCapa(false);
                            if (solCapaInputRef.current) solCapaInputRef.current.value = '';
                          }
                        }}
                      />
                      {solCapaUrl && (
                        <img src={solCapaUrl} alt="Capa do livro" className="mt-2 h-24 w-auto rounded-xl object-cover border border-black/10" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Sinopse do Livro</label>
                      <textarea value={solSinopse} onChange={e => setSolSinopse(e.target.value)} className="w-full bg-black/5 rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#C47E8A] outline-none" rows={3} />
                    </div>

                      <div className="space-y-1">
                        <label className="text-[9px] uppercase tracking-widest font-bold opacity-40">Bio da Escritora</label>
                        <textarea value={solBio} onChange={e => setSolBio(e.target.value)} className="w-full bg-black/5 rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#C47E8A] outline-none" rows={2} />
                      </div>
                    </div>

                    <div className="absolute bottom-0 left-0 right-0 z-30 border-t border-black/10 p-4 bg-[#FDFCFB] backdrop-blur-sm">
                      <button
                        onClick={enviarSolicitacaoEscritora}
                        disabled={solEnviando}
                        className="w-full bg-[#C47E8A] text-white py-4 rounded-2xl font-bold uppercase text-[10px] tracking-[0.3em] shadow-lg hover:shadow-xl hover:scale-[1.01] transition-all disabled:opacity-50"
                      >
                        {solEnviando ? 'Submetendo...' : 'Submeter Obra'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}