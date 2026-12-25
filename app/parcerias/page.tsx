"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Instagram, Star, Heart, Coffee, X, Globe, Copy, Check } from 'lucide-react';
import Image from 'next/image';
import { Button } from "@/components/ui/button";
import { toast } from 'sonner';
import { uploadFile } from '@/lib/upload-client';
import { AquaHeader } from '@/components/AquaHeader';

const bgEditorial = "#FAFAF5"; 
const textoEscuro = "#4A443F";      
const corDestaque = "#8C7B6E";   

interface Editora {
  nome: string;
  img: string;
  link: string;
  website?: string;
  coupon?: string;
  info: string;
}

export default function PaginaParceriasDNA() {
  const [editoras, setEditoras] = useState<Editora[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCoupon, setCopiedCoupon] = useState<string | null>(null);

  const copiarCupom = (codigo: string) => {
    navigator.clipboard?.writeText(codigo);
    setCopiedCoupon(codigo);
    toast.success(`Cupom ${codigo} copiado!`);
    setTimeout(() => setCopiedCoupon(null), 2000);
  };
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const limit = 12;

  const [parceriaModalOpen, setParceriaModalOpen] = useState(false);
  const [parceriaNome, setParceriaNome] = useState(''); // Nova Aliança
  const [parceriaTelefone, setParceriaTelefone] = useState('');
  const [parceriaEmail, setParceriaEmail] = useState('');
  const [parceriaSite, setParceriaSite] = useState('');
  const [parceriaEditora, setParceriaEditora] = useState('');
  const [parceriaDescricao, setParceriaDescricao] = useState('');
  const [parceriaLink, setParceriaLink] = useState(''); // Link / Instagram
  const [parceriaLogoUrl, setParceriaLogoUrl] = useState('');
  const [parceriaUploadingLogo, setParceriaUploadingLogo] = useState(false);
  const parceriaLogoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.style.overflow = parceriaModalOpen ? 'hidden' : 'auto';
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [parceriaModalOpen]);
  const [parceriaEnviando, setParceriaEnviando] = useState(false);
  const [parceriaEnviado, setParceriaEnviado] = useState(false);

  useEffect(() => {
    async function carregarParceiras() {
      setLoading(true);
      try {
        const res = await fetch(`/api/parcerias?page=${page}&limit=${limit}`, { cache: 'no-store' });
        const data = await res.json();
        if (Array.isArray(data?.data)) {
          const lista = data.data.map((p: any) => ({
            nome: p.name,
            img: p.imagem || '',
            link: p.link || '',
            website: p.website || '',
            coupon: p.coupon || '',
            info: p.description || '',
          }));
          setEditoras(lista);
          setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });
        }
      } catch (err) {
        console.error("Erro ao carregar parceiras:", err);
      } finally {
        setLoading(false);
      }
    }
    carregarParceiras();
  }, [page]);

  return (
    <div className="min-h-screen pb-20 pt-18 lg:pt-20 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
      <AquaHeader
        eyebrow="CADERNO DE PARCERIAS · BRASÍLIA"
        badge={`Curadoria Ciclo ${new Date().getFullYear()}`}
        title="Nossas"
        highlight="Parceiras"
        description="Uma xícara de café e uma boa editora: o segredo para os encontros que transformam nossas tardes."
      />

      <main className="w-full px-5 md:px-10 lg:px-14 relative z-10">
        
        {loading ? (
          <div className="text-center py-20 text-sm font-medium opacity-50 text-[#122D34]">Reunindo nossas parceiras...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {editoras.map((editora, idx) => (
              <article
                key={idx}
                className="group bg-white border border-[#2E6F73]/15 rounded-3xl overflow-hidden hover:shadow-[0_16px_40px_rgba(46,111,115,0.10)] transition-all duration-300 grid grid-cols-1 sm:grid-cols-[200px_1fr]"
              >
                {/* Coluna Visual da Marca */}
                <div className="relative bg-[#E2F3F1] p-6 flex flex-col items-center justify-center gap-3 border-b sm:border-b-0 sm:border-r border-[#2E6F73]/12 overflow-hidden">
                  <div className="pointer-events-none absolute -top-8 -left-8 w-24 h-24 rounded-full bg-white/45" />
                  <span className="self-start text-[10px] font-extrabold tracking-[0.22em] text-[#2E6F73] relative z-10">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="relative w-28 h-28 bg-white rounded-full p-3 shadow-sm border border-[#2E6F73]/15 flex items-center justify-center overflow-hidden transition-transform duration-500 group-hover:scale-105 z-10">
                    <Image
                      src={editora.img}
                      alt={editora.nome}
                      fill
                      className="object-contain p-3"
                    />
                  </div>
                </div>

                {/* Conteúdo & Benefício */}
                <div className="flex flex-col justify-between p-6 md:p-7 gap-5">
                  <div className="space-y-2">
                    <span className="inline-block text-[9px] font-bold uppercase tracking-[0.24em] text-[#2E6F73] bg-[#F2FAF9] px-3 py-1 rounded-full">
                      Marca Parceira
                    </span>
                    <h3 className="text-xl md:text-2xl font-extrabold tracking-tight text-[#122D34]">
                      {editora.nome}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#122D34]/75">
                      {editora.info}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {editora.coupon && (
                      <button
                        type="button"
                        onClick={() => copiarCupom(editora.coupon!)}
                        className="w-full bg-[#F7F1E6] hover:bg-[#EFE6D4] border border-[#2E6F73]/20 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 transition-colors text-left"
                      >
                        <div>
                          <span className="text-[9px] uppercase tracking-[0.22em] font-bold text-[#2E6F73] block">
                            Cupom exclusivo · clique para copiar
                          </span>
                          <span className="text-sm font-extrabold tracking-[0.18em] text-[#122D34]">
                            {editora.coupon}
                          </span>
                        </div>
                        <span className="w-8 h-8 rounded-full bg-white text-[#2E6F73] flex items-center justify-center shrink-0 shadow-xs">
                          {copiedCoupon === editora.coupon ? <Check size={14} /> : <Copy size={14} />}
                        </span>
                      </button>
                    )}

                    {(editora.website || editora.link) && (
                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#122D34]/10">
                        <div className="flex items-center gap-2">
                          {editora.website && (
                            <a
                              href={editora.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-[#122D34] hover:text-white bg-[#F2FAF9] hover:bg-[#2E6F73] transition-colors px-4 py-2 rounded-full text-[10px] uppercase tracking-[0.18em] font-bold"
                            >
                              <Globe size={13} />
                              Acessar site
                            </a>
                          )}
                          {editora.link && (
                            <a
                              href={editora.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Instagram"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F2FAF9] text-[#2E6F73] hover:bg-[#86C7C6] hover:text-[#122D34] transition-all text-[10px] font-bold uppercase tracking-[0.18em]"
                            >
                              <Instagram size={14} />
                              Instagram
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-4 mt-10">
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

        <section className="mt-16">
           <div className="bg-[#86C7C6]/35 rounded-3xl p-8 md:p-14 border border-[#2E6F73]/20 text-center space-y-6 relative overflow-hidden">
              <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/40" />

              <div className="space-y-2 relative z-10">
                <Coffee size={24} className="mx-auto text-[#2E6F73]" />
                <h4 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#122D34]">
                  Vamos tomar um <span className="text-[#2E6F73]">café?</span>
                </h4>
              </div>

              <p className="text-sm md:text-base max-w-lg mx-auto leading-relaxed text-[#122D34]/80 relative z-10">
                O Clube das Leitoras é uma rede viva. Se sua marca ou editora acredita no poder da partilha, nosso clube está sempre aberto.
              </p>

              <Button 
                 onClick={() => setParceriaModalOpen(true)}
                 className="mt-2 h-12 px-8 bg-[#122D34] hover:bg-[#2E6F73] text-white rounded-full font-bold uppercase text-[10px] tracking-[0.24em] transition-colors relative z-10"
              >
                Falar com a Gabi
              </Button>
           </div>
        </section>

        {/* ─── MODAL AQUA SPLASH ─── */}
        {parceriaModalOpen && (
          <div className="fixed inset-0 z-[1000000] flex items-start md:items-center justify-center p-4 pt-24 md:pt-20 overflow-y-auto">
            <div className="absolute inset-0 bg-[#122D34]/60 backdrop-blur-sm" onClick={() => setParceriaModalOpen(false)} />
            
            <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[95vh] mt-10 md:mt-0 border border-[#2E6F73]/20">
              <button onClick={() => setParceriaModalOpen(false)} className="absolute right-4 top-4 p-2 hover:bg-[#F2FAF9] rounded-full transition-colors z-10 text-[#122D34]">
                <X size={20} />
              </button>

              <div className="grid md:grid-cols-5 min-h-[70vh] max-h-[95vh] overflow-hidden">
                <div className="hidden md:flex md:col-span-2 bg-[#86C7C6] p-10 flex-col justify-between relative overflow-hidden">
                  <div className="pointer-events-none absolute -bottom-10 -right-10 w-36 h-36 rounded-full bg-white/30" />
                  <div className="space-y-6 relative z-10">
                    <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-[#2E6F73]">
                       <Coffee size={22} />
                    </div>
                    <div className="space-y-3">
                      <h3 className="text-3xl font-extrabold leading-tight text-[#122D34]">Nova <br/><span className="text-white">Aliada</span></h3>
                      <p className="text-[11px] text-[#122D34]/80 leading-relaxed uppercase tracking-[0.18em] font-bold">
                        Buscamos conexões que compartilham o propósito de florescer a literatura feminina.
                      </p>
                    </div>
                  </div>
                  <div className="text-[10px] uppercase tracking-[0.28em] font-bold text-[#122D34]/70 relative z-10">
                    Clube das Leitoras · Parcerias
                  </div>
                </div>

                {/* Coluna do Formulário */}
                <div className="md:col-span-3 p-6 md:p-14 overflow-y-auto max-h-[90vh]">
                  {parceriaEnviado ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-20">
                      <div className="w-16 h-16 bg-[#FAFAF5] border border-[#E5E0D8] rounded-full flex items-center justify-center">
                        <Heart size={24} className="text-[#8C7B6E] animate-pulse" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-3xl font-serif italic text-[#4A443F]">Proposta Recebida!</h4>
                        <p className="text-sm text-[#4A443F]/60 max-w-xs mx-auto">A Gabi recebeu seu convite. Em breve, prepararemos o café para essa conversa.</p>
                      </div>
                      <button onClick={() => { setParceriaModalOpen(false); setParceriaEnviado(false); }} className="text-[10px] uppercase tracking-widest font-bold opacity-60 text-[#4A443F] hover:opacity-100 hover:text-[#8C7B6E] underline underline-offset-8 transition-colors">Voltar ao caderno</button>
                    </div>
                  ) : (
                    <div className="space-y-8">
                      <header className="space-y-2">
                        <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-[#8C7B6E]">Nova Aliança</span>
                        <h2 className="text-2xl text-[#4A443F] font-serif italic tracking-tight">Cadastre sua parceria</h2>
                      </header>

                      <div className="grid grid-cols-1 gap-6">
                        <div className="space-y-4">
                        <div className="group space-y-1">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Nome</label>
                          <input value={parceriaNome} onChange={e => setParceriaNome(e.target.value)} className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F]" />
                        </div>

                        <div className="group space-y-1">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Telefone</label>
                          <input value={parceriaTelefone} onChange={e => setParceriaTelefone(e.target.value)} placeholder="(61) 9xxxx-xxxx" className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F] placeholder:text-[#4A443F]/20" />
                        </div>

                        <div className="group space-y-1">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">E-mail</label>
                          <input value={parceriaEmail} onChange={e => setParceriaEmail(e.target.value)} placeholder="nome@seuevento.com" className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F] placeholder:text-[#4A443F]/20" />
                        </div>

                        <div className="group space-y-1">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Site</label>
                          <input value={parceriaSite} onChange={e => setParceriaSite(e.target.value)} placeholder="https://..." className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F] placeholder:text-[#4A443F]/20" />
                        </div>

                        <div className="group space-y-1">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Nome da Editora</label>
                          <input value={parceriaEditora} onChange={e => setParceriaEditora(e.target.value)} className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F]" />
                        </div>

                        <div className="group space-y-1 mt-2">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Descrição</label>
                          <textarea value={parceriaDescricao} onChange={e => setParceriaDescricao(e.target.value)} className="w-full bg-[#FAFAF5] border border-[#E5E0D8] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#8C7B6E] focus:border-[#8C7B6E] outline-none min-h-30 text-[#4A443F]" />
                        </div>

                        <div className="group space-y-1 mt-2">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Link / Instagram</label>
                          <input value={parceriaLink} onChange={e => setParceriaLink(e.target.value)} placeholder="https://..." className="w-full bg-transparent border-b border-[#E5E0D8] py-2 focus:border-[#8C7B6E] outline-none transition-colors text-sm text-[#4A443F] placeholder:text-[#4A443F]/20" />
                        </div>

                        <div className="group space-y-1 mt-2">
                          <label className="text-[9px] uppercase tracking-widest font-bold opacity-40 text-[#4A443F]">Logo / Identidade Visual</label>
                          <div className="flex items-center gap-4 mt-2">
                            <button
                              type="button"
                              onClick={() => parceriaLogoInputRef.current?.click()}
                              disabled={parceriaUploadingLogo}
                              className="inline-flex items-center justify-center rounded-xl border border-[#E5E0D8] bg-[#FAFAF5] px-4 py-3 text-[10px] uppercase tracking-widest font-bold text-[#4A443F] transition-all hover:bg-white hover:border-[#8C7B6E] disabled:cursor-wait disabled:opacity-50"
                            >
                              {parceriaUploadingLogo ? 'Carregando...' : 'Anexar Logo'}
                            </button>
                            {parceriaLogoUrl && (
                              <span className="text-[10px] text-[#8C7B6E] italic flex-1 truncate">Arquivo anexado ✓</span>
                            )}
                          </div>
                          <input
                            type="file"
                            ref={parceriaLogoInputRef}
                            className="hidden"
                            accept="image/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setParceriaUploadingLogo(true);
                              try {
                                const url = await uploadFile(file);
                                setParceriaLogoUrl(url);
                              } catch (err: any) {
                                alert(err?.message || 'Erro ao enviar logo.');
                              } finally {
                                setParceriaUploadingLogo(false);
                                if (parceriaLogoInputRef.current) parceriaLogoInputRef.current.value = '';
                              }
                            }}
                          />
                        </div>
                      </div>
                      </div>

                      <button
                        onClick={async () => {
                          if (!parceriaNome || !parceriaTelefone || !parceriaEmail || !parceriaSite || !parceriaEditora || !parceriaDescricao || !parceriaLink) {
                            toast.error('Preencha todos os campos obrigatórios.');
                            return;
                          }
                          setParceriaEnviando(true);
                          try {
                            const response = await fetch('/api/solicitacoes', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                tipo: 'parceria',
                                nome: parceriaNome,
                                email: parceriaEmail || 'nao-informado@clube.com',
                                telefone: parceriaTelefone,
                                site: parceriaSite,
                                editora: parceriaEditora,
                                descricao: parceriaDescricao,
                                linkInstagram: parceriaLink,
                                logoUrl: parceriaLogoUrl || null,
                                mensagem: `${parceriaDescricao}`,
                              }),
                            });
                            const data = await response.json().catch(() => ({}));
                            if (!response.ok) {
                              const message = data?.error || 'Erro ao enviar.';
                              toast.error(message);
                              return;
                            }
                            setParceriaEnviado(true);
                            toast.success('Formulário enviado!');
                            setParceriaNome('');
                            setParceriaTelefone('');
                            setParceriaEmail('');
                            setParceriaSite('');
                            setParceriaEditora('');
                            setParceriaDescricao('');
                            setParceriaLink('');
                            setParceriaLogoUrl('');
                          } catch (error) {
                            toast.error('Erro ao enviar.');
                          } finally {
                            setParceriaEnviando(false);
                          }
                        }}
                        disabled={parceriaEnviando}
                        className="w-full bg-[#4A443F] text-white py-4 rounded-xl font-bold uppercase text-[9px] tracking-[0.4em] hover:bg-[#8C7B6E] transition-all disabled:opacity-50 mt-4"
                      >
                        {parceriaEnviando ? 'Enviando...' : 'Enviar'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}