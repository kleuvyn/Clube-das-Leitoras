"use client";

import React, { useEffect, useState } from 'react';
import { Globe, Calendar, Laptop, ArrowRight, Info, Video, Download, Archive, ChevronDown, ChevronUp, Loader2, Youtube, FileText, Send, MessageCircle, Heart, Book, Edit3, Trash2, X } from 'lucide-react';
import Image from 'next/image';
import { Button } from "@/components/ui/button";
import { toast } from 'sonner';
import { normalizeDateValue } from '@/lib/utils';
import { AquaHeader } from '@/components/AquaHeader';

const papelEditorial = "#FDFCFB";
const azulPetroleo = "#2C3E50";
const verdeMusgo = "#4F5E46";
const instagramHeartColor = '#E1306C';

interface Encontro {
  id: string;
  data: string;
  tema: string;
  linkMeet: string | null;
  linkLive: string | null;
  linkDrive: string | null;
  imagem: string | null;
  status: string;
}

interface RodaOnlineData {
  titulo: string;
  autora: string;
  imagem: string;
  parceiro: string;
  descricao: string | string[];
  ambiente: string;
  dataHora: string;
  notaCuradoria: string;
  linkInscricao: string;
  videoUrl: string;
  linkDrive: string;
}

interface ReflexaoRoda {
  id: string;
  autoraNome: string;
  autoraEmail?: string | null;
  texto: string;
  likes?: number;
  curtiu?: boolean;
  replyToId?: string | null;
  createdAt: string | number | Date;
}

function SecaoReflexoesRoda({ rodaId, temaNome }: { rodaId: string; temaNome: string }) {
  const [reflexoes, setReflexoes] = useState<ReflexaoRoda[]>([]);
  const [loadingR, setLoadingR] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [nome, setNome] = useState('');
  const [texto, setTexto] = useState('');
  const [replyToReflectionId, setReplyToReflectionId] = useState<string | null>(null);
  const [replyTexto, setReplyTexto] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(null);
  const [editingReflectionText, setEditingReflectionText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingLike, setSavingLike] = useState<string | null>(null);

  const carregar = async () => {
    setLoadingR(true);
    try {
      const res = await fetch(`/api/rodaonline/reflexoes?rodaId=${rodaId}`, { cache: 'no-store' });
      const data = await res.json();
      setReflexoes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setReflexoes([]);
    } finally { setLoadingR(false); }
  };

  useEffect(() => { carregar(); }, [rodaId]);

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : null;
    };
    const email = getCookie('clube-user-email');
    const uName = getCookie('clube-user-name');
    setUserEmail(email);
    if (uName) setNome(uName);
  }, []);

  const canEditReflection = (reflexao: ReflexaoRoda) => {
    const emailMatch = reflexao.autoraEmail && userEmail && reflexao.autoraEmail.trim().toLowerCase() === userEmail.trim().toLowerCase();
    return Boolean(emailMatch);
  };

  const startEditingReflection = (reflexao: ReflexaoRoda) => {
    setEditingReflectionId(reflexao.id);
    setEditingReflectionText(reflexao.texto);
  };

  const cancelEditingReflection = () => {
    setEditingReflectionId(null);
    setEditingReflectionText('');
  };

  const saveReflectionEdit = async (reflexaoId: string) => {
    if (!editingReflectionText.trim()) return toast.error('O comentário não pode ficar vazio.');
    setSavingEdit(true);
    try {
      const res = await fetch('/api/rodaonline/reflexoes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reflexaoId, texto: editingReflectionText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao atualizar reflexão.');
      } else {
        toast.success('Reflexão atualizada!');
        setReflexoes(prev => prev.map(r => r.id === reflexaoId ? { ...r, texto: editingReflectionText.trim() } : r));
        cancelEditingReflection();
      }
    } catch (err) {
      toast.error('Erro de conexão.');
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteReflection = async (reflexaoId: string) => {
    if (!window.confirm('Excluir esta reflexão?')) return;
    setDeletingId(reflexaoId);
    try {
      const res = await fetch(`/api/rodaonline/reflexoes?id=${encodeURIComponent(reflexaoId)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao excluir reflexão.');
      } else {
        toast.success('Reflexão excluída!');
        setReflexoes(prev => prev.filter(r => r.id !== reflexaoId));
        if (editingReflectionId === reflexaoId) cancelEditingReflection();
      }
    } catch {
      toast.error('Erro de conexão.');
    } finally {
      setDeletingId(null);
    }
  };

  const likeReflection = async (reflexaoId: string) => {
    setSavingLike(reflexaoId);
    try {
      const res = await fetch('/api/rodaonline/reflexoes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reflexaoId, action: 'like' }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao curtir reflexão.');
      } else {
        setReflexoes(prev => prev.map(r => r.id === reflexaoId ? { ...r, likes: data.likes, curtiu: data.curtiu } : r));
      }
    } catch (err) {
      toast.error('Erro de conexão.');
    } finally {
      setSavingLike(null);
    }
  };

  const startReplying = (reflexaoId: string) => {
    setReplyToReflectionId(reflexaoId);
    setReplyTexto('');
  };

  const cancelReplying = () => {
    setReplyToReflectionId(null);
    setReplyTexto('');
  };

  const sendReply = async (reflexaoId: string) => {
    if (!nome.trim() || !replyTexto.trim()) return toast.error('Preencha seu nome e sua resposta.');
    setEnviando(true);
    try {
      const res = await fetch('/api/rodaonline/reflexoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rodaId, autoraNome: nome.trim(), texto: replyTexto.trim(), replyToId: reflexaoId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao enviar resposta.');
      } else {
        toast.success('Resposta publicada!');
        window.dispatchEvent(new Event('missoes:atualizadas'));
        if (data.premiosMissao?.length) toast.success('Missão concluída! Suas Páginas Literárias foram atualizadas.');
        setReplyTexto('');
        setReplyToReflectionId(null);
        carregar();
      }
    } catch { toast.error('Erro de conexão.'); }
    finally { setEnviando(false); }
  };

  const enviar = async () => {
    if (!nome.trim() || !texto.trim()) return toast.error('Preencha seu nome e sua reflexão.');
    setEnviando(true);
    try {
      const res = await fetch('/api/rodaonline/reflexoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rodaId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail || undefined,
          texto: texto.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) toast.error(data.error || 'Erro ao enviar.');
      else {
        toast.success('Reflexão compartilhada!');
        window.dispatchEvent(new Event('missoes:atualizadas'));
        if (data.premiosMissao?.length) toast.success('Missão concluída! Suas Páginas Literárias foram atualizadas.');
        if (data?.conchinhas?.awarded) {
          toast.success(`+${data.conchinhas.pontos} Páginas Literárias pela reflexão!`);
        }
        setTexto('');
        carregar();
      }
    } catch { toast.error('Erro de conexão.'); }
    finally { setEnviando(false); }
  };

  return (
    <div className="mt-6 space-y-5 border-t border-[#2E6F73]/15 pt-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
          Reflexões da Roda — {temaNome}
        </p>
        <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#D5EFED] text-[#2E6F73]">
          +15 Páginas Literárias
        </span>
      </div>

      {loadingR ? (
        <div className="flex justify-center py-6">
          <Loader2 size={20} className="animate-spin text-[#2E6F73]" />
        </div>
      ) : reflexoes.length === 0 ? (
        <p className="text-sm text-[#122D34]/60 text-center py-4">
          Seja a primeira a compartilhar uma reflexão sobre este encontro.
        </p>
      ) : (
        <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
          {reflexoes.map(r => (
            <div key={r.id} className="bg-[#F2FAF9] rounded-2xl p-5 space-y-3 border border-[#2E6F73]/12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#2E6F73] text-white text-xs font-bold flex items-center justify-center">
                    {r.autoraNome.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-xs font-extrabold text-[#122D34]">{r.autoraNome}</span>
                  <span className="text-[11px] text-[#122D34]/45">
                    {normalizeDateValue(r.createdAt).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => likeReflection(r.id)}
                    disabled={savingLike === r.id || r.curtiu}
                    className={`inline-flex items-center gap-1 text-xs font-bold hover:opacity-80 disabled:opacity-40 ${
                      r.curtiu ? 'text-rose-500' : 'text-[#122D34]/65'
                    }`}
                  >
                    <Heart
                      size={14}
                      className={r.curtiu ? 'fill-rose-500 text-rose-500' : ''}
                    />
                    {savingLike === r.id ? '...' : `${r.likes ?? 0}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => startReplying(r.id)}
                    className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-[#122D34]"
                  >
                    Responder
                  </button>
                  {canEditReflection(r) && (
                    <>
                      <button
                        type="button"
                        onClick={() => startEditingReflection(r)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-[#122D34]"
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteReflection(r.id)}
                        disabled={deletingId === r.id}
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-rose-700 disabled:opacity-40"
                      >
                        <Trash2 size={12} /> Excluir
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editingReflectionId === r.id ? (
                <div className="space-y-3">
                  <textarea
                    value={editingReflectionText}
                    onChange={(e) => setEditingReflectionText(e.target.value)}
                    rows={3}
                    className="w-full p-3.5 bg-white rounded-2xl border border-[#2E6F73]/20 text-sm outline-none resize-none"
                  />
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => saveReflectionEdit(r.id)}
                      disabled={savingEdit}
                      className="px-4 py-2 rounded-full bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
                    >
                      {savingEdit ? 'Salvando...' : 'Salvar'}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingReflection}
                      className="px-4 py-2 rounded-full border border-[#2E6F73]/20 text-[10px] font-bold uppercase tracking-widest text-[#122D34]"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm leading-relaxed text-[#122D34]/85">{r.texto}</p>
                  {replyToReflectionId === r.id && (
                    <div className="mt-3 space-y-3 bg-white rounded-2xl p-4 border border-[#2E6F73]/15">
                      <textarea
                        value={replyTexto}
                        onChange={(e) => setReplyTexto(e.target.value)}
                        rows={2}
                        className="w-full p-3 bg-[#F2FAF9] rounded-xl border border-[#2E6F73]/15 text-sm outline-none resize-none"
                        placeholder="Responder a esta reflexão..."
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => sendReply(r.id)}
                          disabled={enviando}
                          className="px-4 py-2 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
                        >
                          {enviando ? 'Enviando...' : 'Responder'}
                        </button>
                        <button
                          type="button"
                          onClick={cancelReplying}
                          className="px-4 py-2 rounded-full border border-[#2E6F73]/20 text-[10px] font-bold uppercase tracking-widest text-[#122D34]"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 bg-[#F2FAF9] rounded-2xl p-5 border border-[#2E6F73]/15">
        <input
          value={nome}
          onChange={e => setNome(e.target.value)}
          placeholder="Seu nome"
          className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-[#2E6F73]/15 text-[#122D34]"
        />
        <textarea
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Compartilhe sua reflexão sobre este encontro..."
          rows={3}
          className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-[#2E6F73]/15 resize-none text-[#122D34]"
        />
        <button
          onClick={enviar}
          disabled={enviando}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#2E6F73] hover:bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.2em] rounded-full disabled:opacity-40 transition-colors"
        >
          {enviando ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
          Compartilhar Reflexão
        </button>
      </div>
    </div>
  );
}

export default function RodaOnlineFuncional() {
  const [conteudo, setConteudo] = useState<RodaOnlineData | null>(null);
  const [heroRodaId, setHeroRodaId] = useState<string | null>(null);
  const [heroAberto, setHeroAberto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [encontros, setEncontros] = useState<Encontro[]>([]);
  const [encerrados, setEncerrados] = useState<Encontro[]>([]);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [pageEncontros, setPageEncontros] = useState(1);
  const [pageEncerrados, setPageEncerrados] = useState(1);
  const limitEncontros = 6;
  const limitEncerrados = 6;

  const toggleAberto = (id: string) =>
    setAbertos(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  useEffect(() => {
    async function carregarRoda() {
      try {
        const res = await fetch('/api/rodaonline');
        const data = await res.json();
        
        const ativas = data.filter((r: any) => r.status === 'ativo');
        const encerradas = data.filter((r: any) => r.status === 'encerrado');

        if (ativas.length > 0) {
          const r = ativas[0];
          setHeroRodaId(r.id);
          setConteudo({
            titulo: r.title || '',
            autora: r.author || '',
            imagem: r.imageUrl || '',
            parceiro: r.parceiro || '',
            descricao: r.description || '',
            ambiente: r.ambiente || '',
            dataHora: r.date ? new Date(r.date).toLocaleString('pt-BR') : '',
            notaCuradoria: r.notaCuradoria || '',
            linkInscricao: r.link || '',
            videoUrl: r.videoUrl || '',
            linkDrive: r.linkDrive || '',
          });
        }

        const mapRoda = (r: any) => ({
          id: r.id,
          data: r.date ? new Date(r.date).toLocaleString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '',
          tema: r.title || '',
          linkMeet: r.link ?? null,
          linkLive: r.videoUrl ?? null,
          linkDrive: r.linkDrive ?? null,
          imagem: r.imageUrl ?? null,
          status: r.status,
        });
        setEncontros(ativas.slice(1).map(mapRoda));
        setEncerrados(encerradas.map(mapRoda));
      } catch (err) {
        console.error("Erro ao carregar roda online:", err);
      } finally {
        setLoading(false);
      }
    }
    carregarRoda();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2FAF9] text-[#2E6F73] text-sm font-semibold">
        Sintonizando a conexão com a nossa Roda...
      </div>
    );
  }

  if (!conteudo) {
    return (
      <div className="min-h-screen pb-20 pt-2 bg-[#F2FAF9] text-[#122D34]">
        <AquaHeader
          eyebrow="EDIÇÃO EXTRA · ENCONTRO DIGITAL"
          badge="Roda Digital"
          title="Roda"
          highlight="On-line"
          description="Para que a distância não seja barreira, mas um novo caminho para as nossas conversas de café e alma."
        />
        <div className="max-w-3xl mx-auto px-5 mt-8">
          <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center text-sm text-[#122D34]/65">
            Nenhum encontro agendado para este momento.
          </div>
        </div>
      </div>
    );
  }

  const paragrafos = Array.isArray(conteudo.descricao)
    ? conteudo.descricao
    : conteudo.descricao
    ? conteudo.descricao.split('\n').filter((p) => p.trim() !== '')
    : [];
  const totalEncontrosPages = Math.max(1, Math.ceil(encontros.length / limitEncontros));
  const totalEncerradosPages = Math.max(1, Math.ceil(encerrados.length / limitEncerrados));
  const encontrosPaginados = encontros.slice((pageEncontros - 1) * limitEncontros, pageEncontros * limitEncontros);
  const encerradosPaginados = encerrados.slice((pageEncerrados - 1) * limitEncerrados, pageEncerrados * limitEncerrados);

  return (
    <div className="min-h-screen pb-20 pt-2 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
      <AquaHeader
        eyebrow="EDIÇÃO EXTRA · ENCONTRO DIGITAL"
        badge="Roda Digital"
        title="Roda"
        highlight="On-line"
        description="Para que a distância não seja barreira, mas um novo caminho para as nossas conversas de café e alma."
      />

      <main className="w-full px-5 md:px-10 lg:px-14 relative z-10 mt-4 space-y-14">
        {/* Matéria em Destaque da Roda On-line (Estilo Blog Editorial) */}
        <article className="bg-white rounded-[2rem] border border-[#2E6F73]/15 overflow-hidden shadow-[0_18px_45px_rgba(46,111,115,0.08)] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 bg-[#E2F3F1] p-6 md:p-8 flex flex-col items-center justify-center relative">
            <div className="w-full max-w-[260px] aspect-3/4 relative bg-white rounded-2xl overflow-hidden shadow-lg border border-[#2E6F73]/15 p-3">
              {conteudo.imagem ? (
                <div className="relative w-full h-full">
                  <Image
                    src={conteudo.imagem}
                    alt={conteudo.titulo}
                    fill
                    className="object-contain rounded-xl"
                  />
                </div>
              ) : (
                <div className="w-full h-full bg-[#D5EFED]/60 rounded-xl flex items-center justify-center text-xs font-bold text-[#2E6F73]">
                  Capa indisponível
                </div>
              )}
            </div>

            {conteudo.parceiro && (
              <div className="mt-5 px-4 py-2 rounded-full bg-white border border-[#2E6F73]/15 shadow-sm text-center">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                  Curadoria · {conteudo.parceiro}
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-6 md:p-10 space-y-6">
            <div className="space-y-3 border-b border-[#122D34]/10 pb-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3.5 py-1 rounded-full bg-[#86C7C6]/45 text-[#122D34] text-[10px] font-bold uppercase tracking-[0.2em]">
                  Encontro em Destaque
                </span>
                {conteudo.dataHora && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F73]">
                    <Calendar size={13} /> {conteudo.dataHora}
                  </span>
                )}
              </div>

              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-[-0.03em] leading-[1.05] text-[#122D34]">
                {conteudo.titulo}
              </h2>

              {conteudo.autora && (
                <p className="text-sm font-bold text-[#2E6F73]">
                  Escrito por {conteudo.autora}
                </p>
              )}
            </div>

            <div className="space-y-3 text-sm md:text-base leading-relaxed text-[#122D34]/85">
              {paragrafos.length > 0 ? (
                paragrafos.map((paragrafo, idx) => <p key={idx}>{paragrafo}</p>)
              ) : (
                <p>Aguardando detalhes da nossa próxima jornada literária...</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#D5EFED] text-[#2E6F73] flex items-center justify-center shrink-0">
                  <Laptop size={20} />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                    Local Digital
                  </span>
                  <span className="text-sm font-bold text-[#122D34] truncate block">
                    {conteudo.ambiente || 'Sala Virtual do Clube'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12 flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#D5EFED] text-[#2E6F73] flex items-center justify-center shrink-0">
                  <Calendar size={20} />
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-[#2E6F73]">
                    Data e Horário
                  </span>
                  <span className="text-sm font-bold text-[#122D34] truncate block">
                    {conteudo.dataHora || 'Em breve'}
                  </span>
                </div>
              </div>
            </div>

            {(conteudo.linkInscricao || conteudo.videoUrl || conteudo.linkDrive) && (
              <div className="flex flex-wrap gap-3">
                {conteudo.linkInscricao && (
                  <a
                    href={conteudo.linkInscricao}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#122D34] hover:bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-[0.2em] rounded-full transition-colors"
                  >
                    <Video size={14} /> Entrar no Meet
                  </a>
                )}
                {conteudo.videoUrl && (
                  <a
                    href={conteudo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold uppercase tracking-[0.2em] rounded-full hover:bg-rose-100 transition-colors"
                  >
                    <Youtube size={14} /> Assistir Gravação
                  </a>
                )}
                {conteudo.linkDrive && (
                  <a
                    href={conteudo.linkDrive}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 bg-[#F2FAF9] text-[#2E6F73] border border-[#2E6F73]/20 text-[10px] font-bold uppercase tracking-[0.2em] rounded-full hover:bg-[#D5EFED] transition-colors"
                  >
                    <Download size={14} /> Material / Drive
                  </a>
                )}
              </div>
            )}

            {heroRodaId && (
              <div className="pt-4 border-t border-[#122D34]/10">
                <button
                  onClick={() => setHeroAberto(p => !p)}
                  className={`inline-flex items-center gap-3 px-6 py-3 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] transition-colors ${
                    heroAberto
                      ? 'bg-[#2E6F73] text-white'
                      : 'bg-[#F2FAF9] border border-[#2E6F73]/25 text-[#2E6F73] hover:bg-[#D5EFED]'
                  }`}
                >
                  <MessageCircle size={15} />
                  {heroAberto ? 'Fechar Reflexões da Roda' : 'Abrir Reflexões da Roda (+15 Folhas)'}
                  {heroAberto ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                {heroAberto && (
                  <div className="mt-4">
                    <SecaoReflexoesRoda rodaId={heroRodaId} temaNome={conteudo.titulo} />
                  </div>
                )}
              </div>
            )}
          </div>
        </article>

        {/* Próximos Encontros (Cards Estilo Blog) */}
        {encontros.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center justify-between border-b border-[#2E6F73]/15 pb-3">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2E6F73] flex items-center gap-2">
                <Calendar size={14} /> Próximos Encontros
              </h2>
              <span className="text-xs font-semibold text-[#122D34]/50">
                {encontros.length} {encontros.length === 1 ? 'encontro' : 'encontros'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {encontrosPaginados.map(enc => (
                <article
                  key={enc.id}
                  className="bg-white rounded-3xl border border-[#2E6F73]/15 overflow-hidden shadow-sm p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-5">
                    {enc.imagem && (
                      <div className="sm:w-32 h-40 shrink-0 rounded-2xl overflow-hidden bg-[#E2F3F1]">
                        <img src={enc.imagem} alt={enc.tema} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="flex-1 space-y-3">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#D5EFED] text-[#2E6F73]">
                        <Calendar size={11} /> {enc.data}
                      </span>
                      <h3 className="text-xl font-extrabold text-[#122D34] leading-snug">{enc.tema}</h3>
                      <div className="flex flex-wrap gap-2">
                        {enc.linkMeet && (
                          <a
                            href={enc.linkMeet}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white bg-[#2E6F73] hover:bg-[#122D34] rounded-full transition-colors"
                          >
                            <Video size={12} /> Entrar no Meet
                          </a>
                        )}
                        {enc.linkDrive && (
                          <a
                            href={enc.linkDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-full border border-[#2E6F73]/25 text-[#2E6F73] hover:bg-[#F2FAF9]"
                          >
                            <Download size={12} /> Material
                          </a>
                        )}
                      </div>
                      <button
                        onClick={() => toggleAberto(enc.id)}
                        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-[#122D34] pt-1"
                      >
                        <MessageCircle size={12} />
                        {abertos.has(enc.id) ? 'Fechar Reflexões' : 'Abrir Reflexões'}
                        {abertos.has(enc.id) ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </button>
                    </div>
                  </div>
                  {abertos.has(enc.id) && <SecaoReflexoesRoda rodaId={enc.id} temaNome={enc.tema} />}
                </article>
              ))}
            </div>

            {totalEncontrosPages > 1 && (
              <div className="flex items-center justify-center gap-4 pt-2">
                <button
                  onClick={() => setPageEncontros(p => Math.max(1, p - 1))}
                  disabled={pageEncontros === 1}
                  className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35"
                >
                  ← Anterior
                </button>
                <span className="text-xs font-bold text-[#122D34]/65">
                  {pageEncontros} / {totalEncontrosPages}
                </span>
                <button
                  onClick={() => setPageEncontros(p => Math.min(totalEncontrosPages, p + 1))}
                  disabled={pageEncontros >= totalEncontrosPages}
                  className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35"
                >
                  Próxima →
                </button>
              </div>
            )}
          </section>
        )}

        {/* Encontros Anteriores (Arquivo Estilo Blog) */}
        {encerrados.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center justify-between border-b border-[#2E6F73]/15 pb-3">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2E6F73] flex items-center gap-2">
                <Archive size={14} /> Encontros Anteriores
              </h2>
              <span className="text-xs font-semibold text-[#122D34]/50">
                {encerrados.length} {encerrados.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            <div className="space-y-5">
              {encerradosPaginados.map(enc => (
                <article
                  key={enc.id}
                  className="bg-white rounded-3xl border border-[#2E6F73]/15 shadow-sm overflow-hidden transition-all"
                >
                  <button
                    onClick={() => toggleAberto(enc.id)}
                    className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-6 md:p-8 text-left hover:bg-[#F2FAF9]/60 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-6 flex-1">
                      <div className="w-full sm:w-28 h-36 rounded-2xl overflow-hidden bg-[#E2F3F1] border border-[#2E6F73]/12 shrink-0 flex items-center justify-center">
                        {enc.imagem ? (
                          <img src={enc.imagem} alt={enc.tema} className="w-full h-full object-cover" />
                        ) : (
                          <Archive className="text-[#2E6F73]/40" size={24} />
                        )}
                      </div>

                      <div className="flex-1 space-y-2.5">
                        <span className="inline-block px-3 py-1 rounded-full bg-[#F2FAF9] text-[#2E6F73] text-[10px] font-bold uppercase tracking-[0.18em]">
                          {enc.data}
                        </span>
                        <h3 className="text-2xl font-extrabold text-[#122D34] leading-snug">
                          {enc.tema}
                        </h3>
                        <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]">
                          {abertos.has(enc.id) ? 'Fechar registro' : 'Ler gravação & deixar reflexão'}
                          <ChevronDown
                            size={14}
                            className={`transition-transform ${abertos.has(enc.id) ? 'rotate-180' : ''}`}
                          />
                        </span>
                      </div>
                    </div>
                  </button>

                  {abertos.has(enc.id) && (
                    <div className="px-6 pb-8 md:px-8 space-y-5 border-t border-[#122D34]/8 pt-5">
                      {(enc.linkLive || enc.linkDrive) && (
                        <div className="flex flex-wrap gap-3">
                          {enc.linkLive && (
                            <a
                              href={enc.linkLive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                            >
                              <Youtube size={14} /> Gravação do Encontro
                            </a>
                          )}
                          {enc.linkDrive && (
                            <a
                              href={enc.linkDrive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/25 text-[#2E6F73] hover:bg-[#D5EFED] text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
                            >
                              <FileText size={14} /> Material de Estudo
                            </a>
                          )}
                        </div>
                      )}

                      <SecaoReflexoesRoda rodaId={enc.id} temaNome={enc.tema} />
                    </div>
                  )}
                </article>
              ))}
            </div>

            {totalEncerradosPages > 1 && (
              <div className="flex items-center justify-center gap-4 pt-4">
                <button
                  onClick={() => setPageEncerrados(p => Math.max(1, p - 1))}
                  disabled={pageEncerrados === 1}
                  className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35"
                >
                  ← Anterior
                </button>
                <span className="text-xs font-bold text-[#122D34]/65">
                  {pageEncerrados} / {totalEncerradosPages}
                </span>
                <button
                  onClick={() => setPageEncerrados(p => Math.min(totalEncerradosPages, p + 1))}
                  disabled={pageEncerrados >= totalEncerradosPages}
                  className="px-5 py-2.5 rounded-full font-bold uppercase text-[10px] tracking-[0.2em] bg-[#2E6F73] text-white disabled:opacity-35"
                >
                  Próxima →
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}