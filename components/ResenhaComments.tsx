"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, Send, Loader2, Edit3, X, Heart, Book, ImagePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeDateValue } from '@/lib/utils';
import { uploadFile } from '@/lib/upload-client';

interface Comentario {
  id: string;
  autoraNome: string;
  autoraEmail?: string | null;
  texto: string;
  fotoUrl?: string | null;
  deletedAt?: string | number | null;
  likes?: number;
  curtiu?: boolean;
  replyToId?: string | null;
  createdAt: string | number | Date;
}

type Props = {
  resenhaId: string;
  tituloResenha?: string;
  aberto?: boolean;
  isStandalone?: boolean;
};

export default function ResenhaComments({ resenhaId, tituloResenha, aberto: abertoProp, isStandalone }: Props) {
  const [aberto, setAberto] = useState<boolean>(abertoProp ?? false);
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [nome, setNome] = useState('');
  const [texto, setTexto] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [replyToCommentId, setReplyToCommentId] = useState<string | null>(null);
  const [replyTexto, setReplyTexto] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingLike, setSavingLike] = useState<string | null>(null);

  const primaryColor = isStandalone ? '#000000' : '#2C3E50';
  const primaryFaded = isStandalone ? 'rgba(0,0,0,0.7)' : 'rgba(44,62,80,0.7)';
  const instagramHeartColor = '#E1306C';

  const carregar = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/comentarios?resenhaId=${resenhaId}`, { cache: 'no-store' });
      const data = await res.json();
      setComentarios(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setComentarios([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : null;
    };

    setUserEmail(getCookie('clube-user-email'));

  }, []);

  const curtirComentario = async (comentarioId: string) => {
    setSavingLike(comentarioId);
    try {
      const res = await fetch('/api/comentarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: comentarioId, action: 'like' }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao curtir o comentário.');
      } else {
        setComentarios((prev) => prev.map((c) => c.id === comentarioId ? { ...c, likes: data.likes, curtiu: data.curtiu } : c));
      }
    } catch (err) {
      toast.error('Erro de conexão.');
    } finally {
      setSavingLike(null);
    }
  };

  useEffect(() => {
    if (aberto) carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, resenhaId]);

  useEffect(() => {
    if (typeof abertoProp === 'boolean' && abertoProp !== aberto) setAberto(abertoProp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abertoProp]);

  const handleSelectFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Imagem muito grande. Use uma imagem com menos de 10 MB.');
      e.target.value = '';
      return;
    }
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoFile(file);
    setFotoPreview(URL.createObjectURL(file));
    e.target.value = '';
  };

  const limparFoto = () => {
    if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    setFotoFile(null);
    setFotoPreview(null);
  };

  const enviar = async () => {
    if (!nome.trim() || (!texto.trim() && !fotoFile)) {
      return toast.error('Preencha seu nome e seu comentário (ou adicione uma foto).');
    }
    setEnviando(true);
    try {
      let fotoUrl: string | null = null;
      if (fotoFile) {
        fotoUrl = await uploadFile(fotoFile);
      }
      const res = await fetch('/api/comentarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resenhaId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail,
          texto: texto.trim(),
          fotoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) toast.error(data.error || 'Erro ao enviar.');
      else {
        toast.success('Comentário publicado!');
        setTexto('');
        limparFoto();
        carregar();
      }
    } catch (err: any) {
      toast.error(err?.message || 'Erro de conexão.');
    } finally {
      setEnviando(false);
    }
  };

  const canEditComment = (comentario: Comentario) => {
    return Boolean(!comentario.deletedAt && comentario.autoraEmail && userEmail && comentario.autoraEmail.trim().toLowerCase() === userEmail.trim().toLowerCase());
  };

  const startEditing = (comentario: Comentario) => {
    setEditingCommentId(comentario.id);
    setEditingText(comentario.texto);
  };

  const cancelEditing = () => {
    setEditingCommentId(null);
    setEditingText('');
  };

  const startReplying = (comentarioId: string) => {
    setReplyToCommentId(comentarioId);
    setReplyTexto('');
  };

  const cancelReplying = () => {
    setReplyToCommentId(null);
    setReplyTexto('');
  };

  const sendReply = async (comentarioId: string) => {
    if (!nome.trim() || !replyTexto.trim()) return toast.error('Preencha seu nome e sua resposta.');
    setEnviando(true);
    try {
      const res = await fetch('/api/comentarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resenhaId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail,
          texto: replyTexto.trim(),
          replyToId: comentarioId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao responder comentário.');
      } else {
        toast.success('Resposta publicada!');
        setReplyTexto('');
        setReplyToCommentId(null);
        carregar();
      }
    } catch (err) {
      toast.error('Erro de conexão.');
    } finally {
      setEnviando(false);
    }
  };

  const saveEdit = async (comentarioId: string) => {
    if (!editingText.trim()) return toast.error('O comentário não pode ficar vazio.');
    setSavingEdit(true);
    try {
      const res = await fetch('/api/comentarios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: comentarioId, texto: editingText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erro ao atualizar comentário.');
      } else {
        toast.success('Comentário atualizado!');
        setComentarios((prev) => prev.map((c) => c.id === comentarioId ? { ...c, texto: editingText.trim() } : c));
        cancelEditing();
      }
    } catch (err) {
      toast.error('Erro de conexão.');
    } finally {
      setSavingEdit(false);
    }
  };

  const removeComment = async (id: string) => {
    if (!window.confirm('Apagar seu comentário? As respostas serão preservadas.')) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/comentarios?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao apagar comentário.');
      setComentarios((prev) => prev.map((c) => c.id === id
        ? { ...c, autoraNome: 'Comentário removido', autoraEmail: null, texto: '', fotoUrl: null, deletedAt: new Date().toISOString() }
        : c));
      cancelEditing();
      toast.success('Comentário apagado.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erro ao apagar comentário.');
    } finally {
      setDeletingId(null);
    }
  };

  const commentActions = (c: Comentario) => canEditComment(c) && (
    <>
      <button type="button" onClick={() => startEditing(c)} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest" style={{ color: primaryColor }}>
        <Edit3 size={12} /> Editar
      </button>
      <button type="button" onClick={() => removeComment(c.id)} disabled={deletingId === c.id} className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest disabled:opacity-40" style={{ color: primaryColor }}>
        <Trash2 size={12} /> Apagar
      </button>
    </>
  );

  return (
    <div className={`border-t border-black/5 pt-10 mt-10 ${isStandalone ? 'text-black' : ''}`} id={`comentarios-${resenhaId}`} style={{ color: primaryColor }}>
      <div className="flex items-center gap-4 w-full text-left group" style={{ color: primaryColor }}>
        <div className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center shrink-0" style={{ color: '#2C3E50' }}>
          <MessageCircle size={14} />
        </div>
        <div className="flex-1">
          <p className="text-[9px] font-bold uppercase tracking-[0.5em] opacity-30">
            {comentarios.length > 0 ? `${comentarios.length} comentário${comentarios.length > 1 ? 's' : ''}` : 'Comentários'}
          </p>
          {aberto ? (
            <p className="text-lg italic font-light leading-tight" style={{ color: primaryFaded }}>Comentários</p>
          ) : (
            <Link 
              href={`/resenhas/${resenhaId}#comentarios`} 
              className="text-lg italic font-light leading-tight underline flex items-center gap-2" 
              style={{ color: primaryFaded }}
              onClick={() => setIsNavigating(true)}
            >
              Abrir {tituloResenha ?? 'Comentários'}
              {isNavigating && <Loader2 size={14} className="animate-spin opacity-50" />}
            </Link>
          )}
        </div>
      </div>

      {aberto && (
        <div className="mt-8 space-y-8">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin opacity-20"/></div>
          ) : comentarios.length === 0 ? (
            <p className="text-center italic text-sm opacity-30 py-8" style={{ color: primaryColor }}>Seja a primeira a comentar sobre <em>{tituloResenha}</em>.</p>
          ) : (
            <div className="space-y-4">
              {comentarios.filter(c => !c.replyToId).map(c => {
                const isExpanded = expandedIds.has(c.id);
                const replies = comentarios.filter((reply) => reply.replyToId === c.id);
                return (
                  <div key={c.id} className="bg-white/60 border border-black/5 rounded-3xl p-6 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Book size={14} style={{ color: primaryColor }} />
                        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: primaryColor }}>{c.autoraNome}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {commentActions(c)}
                        <span className="text-[9px] opacity-30" style={{ color: primaryColor }}>
                          {normalizeDateValue(c.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                    {editingCommentId === c.id ? (
                      <div className="space-y-3">
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={4}
                          className="w-full p-4 bg-white rounded-2xl border border-black/10 text-sm outline-none resize-none"
                        />
                        <div className="flex flex-wrap gap-3">
                          {!c.deletedAt && <button
                            type="button"
                            onClick={() => saveEdit(c.id)}
                            disabled={savingEdit}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2C3E50] text-white text-[10px] font-bold uppercase tracking-[0.2em] disabled:opacity-40"
                          >
                            {savingEdit ? 'Salvando...' : 'Salvar'}
                          </button>}
                          {!c.deletedAt && <button
                            type="button"
                            onClick={cancelEditing}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-black/10 text-[10px] font-bold uppercase tracking-[0.2em]"
                          >
                            <X size={12} /> Cancelar
                          </button>}
                        </div>
                      </div>
                    ) : (
                      <>
                        {c.texto && (
                          <p
                            className="text-sm italic leading-relaxed"
                            style={isExpanded ? {
                              color: primaryFaded,
                              textAlign: 'justify',
                            } : {
                              color: primaryFaded,
                              textAlign: 'justify',
                              overflow: 'hidden',
                              display: '-webkit-box',
                              WebkitBoxOrient: 'vertical',
                              WebkitLineClamp: 4,
                            }}
                          >
                            &quot;{c.texto}&quot;
                          </p>
                        )}
                        {c.fotoUrl && (
                          <a href={c.fotoUrl} target="_blank" rel="noopener noreferrer" className="block pt-2">
                            <img
                              src={c.fotoUrl}
                              alt={`Foto enviada por ${c.autoraNome}`}
                              className="max-h-72 rounded-2xl object-cover border border-black/10"
                            />
                          </a>
                        )}
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => curtirComentario(c.id)}
                              disabled={savingLike === c.id || c.curtiu}
                              className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest hover:opacity-80 disabled:opacity-40 ${c.curtiu ? 'text-[#E1306C]' : 'text-[#2C3E50]'}`}
                            >
                              <Heart
                                size={14}
                                fill={c.curtiu ? instagramHeartColor : 'none'}
                                style={{ color: c.curtiu ? instagramHeartColor : primaryColor }}
                              />
                              {savingLike === c.id ? '...' : `${c.likes ?? 0}`}
                            </button>
                            <button
                              type="button"
                              onClick={() => startReplying(c.id)}
                              className="text-[10px] font-bold uppercase tracking-widest underline opacity-70 hover:opacity-100"
                              style={{ color: primaryColor }}
                            >
                              Responder
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            {c.texto.length > 240 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedIds(prev => {
                                    const next = new Set(prev);
                                    if (next.has(c.id)) next.delete(c.id);
                                    else next.add(c.id);
                                    return next;
                                  });
                                }}
                                className="text-[10px] font-bold uppercase tracking-widest underline opacity-70 hover:opacity-100"
                                style={{ color: primaryColor }}
                              >
                                {isExpanded ? 'Ler menos' : 'Ler mais'}
                              </button>
                            ) : <span />}
                          </div>
                        </div>
                        {!c.deletedAt && replyToCommentId === c.id && (
                          <div className="mt-4 space-y-3 bg-[#F7F7F5] rounded-3xl p-4 border border-black/5">
                            <textarea
                              value={replyTexto}
                              onChange={(e) => setReplyTexto(e.target.value)}
                              rows={3}
                              className="w-full p-4 bg-white rounded-2xl border border-black/10 text-sm outline-none resize-none"
                              placeholder="Responder a este comentário..."
                            />
                            <div className="flex flex-wrap gap-3">
                              <button
                                type="button"
                                onClick={() => sendReply(c.id)}
                                disabled={enviando}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2C3E50] text-white text-[10px] font-bold uppercase tracking-[0.2em] disabled:opacity-40"
                              >
                                {enviando ? 'Enviando...' : 'Responder'}
                              </button>
                              <button
                                type="button"
                                onClick={cancelReplying}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-black/10 text-[10px] font-bold uppercase tracking-[0.2em]"
                              >
                                <X size={12} /> Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                        {replies.length > 0 && (
                          <div className="space-y-3 mt-4 pl-5 border-l border-black/10">
                            {replies.map((reply) => (
                              <div key={reply.id} className="bg-[#FCFBF7] rounded-3xl p-4 border border-black/5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: primaryColor }}>{reply.autoraNome}</span>
                                  <span className="text-[8px] opacity-40" style={{ color: primaryColor }}>
                                    {normalizeDateValue(reply.createdAt).toLocaleDateString('pt-BR')}
                                  </span>
                                  {commentActions(reply)}
                                </div>
                                {editingCommentId === reply.id ? (
                                  <div className="space-y-2">
                                    <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={2}
                                      className="w-full p-3 bg-white rounded-xl border border-black/10 text-sm" />
                                    <button type="button" onClick={() => saveEdit(reply.id)} disabled={savingEdit} className="text-xs font-bold mr-3">
                                      {savingEdit ? 'Salvando...' : 'Salvar'}
                                    </button>
                                    <button type="button" onClick={cancelEditing} className="text-xs font-bold">Cancelar</button>
                                  </div>
                                ) : <p className="text-sm italic leading-relaxed" style={{ color: primaryFaded }}>{reply.texto}</p>}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-3 bg-white/40 rounded-3xl p-6 border border-black/5">
            <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome" className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-black/5 font-alice" style={{ color: primaryColor }} />
            <textarea value={texto} onChange={e => setTexto(e.target.value)} placeholder="Compartilhe sua opinião sobre esta resenha..." rows={3} className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-black/5 resize-none font-alice" style={{ color: primaryColor }} />
            {fotoPreview && (
              <div className="relative inline-block">
                <img src={fotoPreview} alt="Prévia da foto" className="max-h-40 rounded-xl object-cover border border-black/10" />
                <button
                  type="button"
                  onClick={limparFoto}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-black/80 text-white flex items-center justify-center"
                  title="Remover foto"
                >
                  <X size={12} />
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-black/10 text-[10px] font-bold uppercase tracking-widest cursor-pointer hover:bg-black/5 transition-colors" style={{ color: primaryColor }}>
                <ImagePlus size={14} />
                {fotoFile ? 'Trocar foto' : 'Adicionar foto (até 10 MB)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleSelectFoto}
                  className="hidden"
                />
              </label>
              <button onClick={enviar} disabled={enviando} className="flex items-center gap-2 px-5 py-2.5 text-white text-[10px] font-bold uppercase tracking-widest rounded-xl disabled:opacity-40" style={{ backgroundColor: '#2C3E50' }}>
                {enviando ? <Loader2 size={12} className="animate-spin"/> : <Send size={12}/>} Publicar Comentário
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
