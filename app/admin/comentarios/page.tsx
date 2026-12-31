"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  Trash2, ShieldCheck, MessageCircle, AlertCircle,
  Loader2, CheckCircle2, ShieldAlert, Save, Plus, X,
  Filter, AlertTriangle, MessageSquare,
} from 'lucide-react';
import { analyzeContentModeration } from '@/lib/content-moderation';
import { normalizeDateValue } from '@/lib/utils';

const azulLogo = "var(--page-color)";

function ModerationBadge({ texto, nome }: { texto: string; nome: string }) {
  const r = analyzeContentModeration(`${nome} ${texto}`);
  if (r.blocked) return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[9px] font-bold uppercase tracking-wider">
      <ShieldAlert size={10} /> Bloqueado
    </span>
  );
  if (r.score > 0) return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-slate-900 text-[9px] font-bold uppercase tracking-wider">
      <AlertTriangle size={10} /> Suspeito
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[9px] font-bold uppercase tracking-wider">
      <ShieldCheck size={10} /> Ok
    </span>
  );
}

interface Comentario {
  id: string;
  livroDoMesId: string | null;
  autoraNome: string;
  autoraEmail: string | null;
  texto: string;
  createdAt: string;
}

export default function ComentariosAdmin() {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [loadingComent, setLoadingComent] = useState(true);
  const [pageComentarios, setPageComentarios] = useState(1);
  const [paginationComentarios, setPaginationComentarios] = useState({ total: 0, pages: 0, hasMore: false });
  const limitComentarios = 20;
  const [filtroMod, setFiltroMod] = useState<'todos' | 'suspeitos'>('todos');

  
  const [extras, setExtras] = useState<string[]>([]);
  const [novaPalavra, setNovaPalavra] = useState('');
  const [savingFilter, setSavingFilter] = useState(false);
  const [termsBase, setTermsBase] = useState<string[]>([]);

  const loadComentarios = useCallback(async (pageNum = pageComentarios) => {
    setLoadingComent(true);
    try {
      const [comentRes, filtroRes] = await Promise.all([
        fetch(`/api/comentarios?page=${pageNum}&limit=${limitComentarios}`),
        fetch('/api/admin/moderacao'),
      ]);
      if (!comentRes.ok || !filtroRes.ok) throw new Error('Não foi possível carregar os comentários e o filtro.');
      const comentData = await comentRes.json();
      const fData = await filtroRes.json();
      setComentarios(Array.isArray(comentData.data) ? comentData.data : []);
      setPaginationComentarios(comentData.pagination || { total: 0, pages: 0, hasMore: false });
      setExtras(fData.extras ?? []);
      setTermsBase(fData.termsBase ?? []);
    } catch (e) {
      console.error(e);
      toast.error('Não foi possível carregar os comentários e o filtro de palavras.');
    }
    finally { setLoadingComent(false); }
  }, [pageComentarios]);

  useEffect(() => { loadComentarios(pageComentarios); }, [loadComentarios, pageComentarios]);

  
  const handleAddPalavra = () => {
    const p = novaPalavra.trim().toLowerCase();
    if (!p || extras.includes(p)) return;
    setExtras(prev => [...prev, p]);
    setNovaPalavra('');
  };

  const handleRemovePalavra = (p: string) => {
    setExtras(prev => prev.filter(e => e !== p));
  };

  const handleSaveFiltro = async () => {
    setSavingFilter(true);
    try {
      const res = await fetch('/api/admin/moderacao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extras }),
      });
      if (!res.ok) throw new Error();
      toast.success('Filtro de palavras salvo!');
    } catch { toast.error('Erro ao salvar o filtro.'); }
    finally { setSavingFilter(false); }
  };

  const handleDeletarComentario = async (id: string) => {
    if (!confirm('Remover este comentário?')) return;
    try {
      const res = await fetch(`/api/comentarios?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      toast.success('Comentário removido!');
      setComentarios(prev => prev.filter(c => c.id !== id));
    } catch { toast.error('Erro ao remover.'); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-16 animate-in fade-in duration-500 pb-20 font-alice text-slate-900">

      
      <section className="space-y-6">
        <header className="flex items-center justify-between border-t pt-8" style={{ borderColor: 'var(--page-color-20)' }}>
          <div>
            <h2 className="font-serif text-3xl italic">
              Bate-Papo das <span style={{ color: azulLogo }} className="not-italic">Leitoras</span>
            </h2>
            <p className="text-slate-500 mt-1 italic text-sm">Modere os comentários e configure o filtro de palavras.</p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-6">

            
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-5">
              {(() => {
                const suspeitos = comentarios.filter(c => analyzeContentModeration(`${c.autoraNome} ${c.texto}`).score > 0);
                const filtrados = filtroMod === 'suspeitos' ? suspeitos : comentarios;
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 flex items-center gap-2">
                        <MessageSquare size={14} style={{ color: azulLogo }} /> Comentários
                        <span className="ml-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-500">{comentarios.length}</span>
                      </h3>
                      <div className="flex gap-2">
                        <button onClick={() => setFiltroMod('todos')} className={`px-3 py-1.5 rounded-xl text-[9px] font-bold uppercase tracking-wider transition-all ${filtroMod === 'todos' ? 'text-white' : 'bg-slate-50 text-slate-400'}`} style={filtroMod === 'todos' ? { backgroundColor: azulLogo } : {}}>Todos</button>
                        <button onClick={() => setFiltroMod('suspeitos')} className={`px-3 py-1.5 rounded-xl text-[9px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 ${filtroMod === 'suspeitos' ? 'bg-amber-500 text-white' : 'bg-slate-50 text-slate-400'}`}>
                          <AlertTriangle size={10} /> Suspeitos {suspeitos.length > 0 && <span className="bg-white/30 rounded-full px-1">{suspeitos.length}</span>}
                        </button>
                      </div>
                    </div>

                    {loadingComent ? (
                      <div className="flex justify-center py-8"><Loader2 className="animate-spin text-slate-200" size={24} /></div>
                    ) : filtrados.length === 0 ? (
                      <div className="py-10 text-center">
                        <MessageCircle size={28} className="mx-auto mb-3 text-slate-100" />
                        <p className="text-slate-300 italic text-sm">{filtroMod === 'suspeitos' ? 'Nenhum comentário suspeito.' : 'Nenhum comentário ainda.'}</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                        {filtrados.map(c => (
                          <div key={c.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 group flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-white border border-slate-100 flex items-center justify-center text-sm font-bold shrink-0" style={{ color: azulLogo }}>
                              {c.autoraNome.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="text-[10px] font-black text-slate-600 uppercase">{c.autoraNome}</span>
                                <ModerationBadge texto={c.texto} nome={c.autoraNome} />
                                <span className="text-[9px] text-slate-300 ml-auto">{normalizeDateValue(c.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                              </div>
                              <p className="text-[11px] italic text-slate-600 leading-relaxed">"{c.texto}"</p>
                            </div>
                            <button onClick={() => handleDeletarComentario(c.id)} className="opacity-0 group-hover:opacity-100 text-slate-200 hover:text-rose-400 transition-all p-1 shrink-0">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {!loadingComent && paginationComentarios.pages > 1 && (
                      <div className="flex items-center justify-center gap-4 pt-4">
                        <button
                          onClick={() => setPageComentarios(p => Math.max(1, p - 1))}
                          disabled={pageComentarios === 1}
                          className="px-4 py-2 rounded-lg font-bold uppercase text-[9px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                          style={{ backgroundColor: pageComentarios === 1 ? '#ddd' : azulLogo, color: 'white' }}
                        >
                          ← Anterior
                        </button>
                        <span className="text-xs text-slate-500 italic">{pageComentarios}/{paginationComentarios.pages}</span>
                        <button
                          onClick={() => setPageComentarios(p => p + 1)}
                          disabled={!paginationComentarios.hasMore}
                          className="px-4 py-2 rounded-lg font-bold uppercase text-[9px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                          style={{ backgroundColor: !paginationComentarios.hasMore ? '#ddd' : azulLogo, color: 'white' }}
                        >
                          Próxima →
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 flex items-center gap-2">
                  <Filter size={14} style={{ color: azulLogo }} /> Filtro de Palavras Ofensivas
                </h3>
                <Button onClick={handleSaveFiltro} disabled={savingFilter} className="h-9 px-5 rounded-xl text-white text-[10px] font-bold uppercase tracking-wider border-none" style={{ backgroundColor: azulLogo }}>
                  {savingFilter ? <Loader2 size={12} className="animate-spin" /> : <><Save size={11} className="mr-1.5" /> Salvar Filtro</>}
                </Button>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3">Lista padrão do sistema ({termsBase.length} termos)</p>
                <div className="flex flex-wrap gap-2">
                  {termsBase.map(t => (
                    <span key={t} className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-400 text-[9px] font-mono">{t}</span>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Palavras extras personalizadas</p>
                <div className="flex gap-2">
                  <input
                    value={novaPalavra}
                    onChange={e => setNovaPalavra(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddPalavra()}
                    placeholder="Digite uma palavra e pressione Enter..."
                    className="flex-1 p-3 bg-slate-50 rounded-xl text-sm outline-none border border-slate-100"
                  />
                  <button onClick={handleAddPalavra} className="p-3 rounded-xl text-white" style={{ backgroundColor: azulLogo }}>
                    <Plus size={16} />
                  </button>
                </div>
                {extras.length === 0 ? (
                  <p className="text-[10px] text-slate-300 italic text-center py-2">Nenhuma palavra extra configurada.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {extras.map(p => (
                      <span key={p} className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50 text-rose-600 text-[10px] font-bold border border-rose-100">
                        {p}
                        <button onClick={() => handleRemovePalavra(p)} className="hover:text-rose-800 transition-colors"><X size={10} /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          
          <aside className="space-y-6">
            <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm sticky top-8 space-y-6">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-start gap-3">
                <CheckCircle2 className="text-emerald-600 shrink-0" size={18} />
                <p className="text-[10px] text-emerald-800 italic leading-relaxed font-medium">
                  <strong>Automação:</strong> Comentários bloqueados pelo filtro nunca chegam ao banco de dados.
                </p>
              </div>
              <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--page-color-05)', borderColor: 'var(--page-color-20)' }}>
                <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Resumo da Moderação</p>
                {(() => {
                  const suspeitos = comentarios.filter(c => analyzeContentModeration(`${c.autoraNome} ${c.texto}`).score > 0);
                  return (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400 text-[11px]">Total de comentários</span>
                        <span className="font-bold text-slate-700">{comentarios.length}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400 text-[11px]">Suspeitos</span>
                        <span className={`font-bold ${suspeitos.length > 0 ? 'text-amber-500' : 'text-slate-300'}`}>{suspeitos.length}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400 text-[11px]">Palavras no filtro</span>
                        <span className="font-bold text-slate-700">{extras.length} extras</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </aside>
        </div>

        <footer className="text-center pt-2">
          <div className="inline-flex items-center gap-2 px-5 py-3 bg-[#F8FAFC] rounded-full border border-slate-100">
            <AlertCircle size={13} className="text-slate-300" />
            <p className="text-[10px] text-slate-400 italic">Comentários bloqueados pelo filtro automático nunca chegam ao banco.</p>
          </div>
        </footer>
      </section>
    </div>
  );
}
