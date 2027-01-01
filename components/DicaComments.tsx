"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle, Send, Loader2, Heart, Edit3, X, Reply, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { normalizeDateValue } from "@/lib/utils";
import { uploadFile } from "@/lib/upload-client";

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

type Props = ({ dicaId: string; livroDoMesId?: never } | { livroDoMesId: string; dicaId?: never }) & {
  apareceNaGaleria?: boolean;
};

export default function DicaComments({ dicaId, livroDoMesId, apareceNaGaleria = false }: Props) {
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [nome, setNome] = useState("");
  const [texto, setTexto] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyTexto, setReplyTexto] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingLike, setSavingLike] = useState<string | null>(null);

  const carregar = async () => {
    setLoading(true);
    try {
      const parametros = new URLSearchParams();
      if (dicaId) parametros.set("dicaId", dicaId);
      else if (livroDoMesId) parametros.set("livroDoMesId", livroDoMesId);
      else throw new Error("Conteúdo não informado.");
      const res = await fetch(`/api/comentarios?${parametros}`, { cache: 'no-store' });
      if (!res.ok) throw new Error("Não foi possível carregar os comentários.");
      const data = await res.json();
      setComentarios(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erro ao carregar comentários:", err);
      toast.error("Não foi possível carregar os comentários.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return match ? decodeURIComponent(match[1]) : null;
    };

    const email = getCookie("clube-user-email");
    const cookieName = getCookie("clube-user-name");
    setUserEmail(email);
    if (cookieName) setNome(cookieName);

  }, []);

  useEffect(() => {
    if (dicaId || livroDoMesId) carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dicaId, livroDoMesId]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || (!texto.trim() && !foto)) {
      return toast.error("Preencha seu nome e seu comentário ou adicione uma foto.");
    }
    setEnviando(true);
    try {
      const fotoUrl = foto ? await uploadFile(foto) : null;
      const res = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dicaId,
          livroDoMesId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail,
          texto: texto.trim(),
          fotoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao enviar comentário.");
      } else {
        toast.success("Comentário publicado!");
        window.dispatchEvent(new Event('missoes:atualizadas'));
        if (data.premiosMissao?.length) toast.success("Missão concluída! Suas Páginas Literárias foram atualizadas.");
        if (data.avisoMissao) toast.warning(data.avisoMissao);
        setTexto("");
        setFoto(null);
        setComentarios((prev) => [data, ...prev]);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro de conexão.");
    } finally {
      setEnviando(false);
    }
  };

  const enviarResposta = async (parentId: string) => {
    if (!nome.trim() || !replyTexto.trim()) {
      return toast.error("Preencha seu nome e sua resposta.");
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dicaId,
          livroDoMesId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail,
          texto: replyTexto.trim(),
          replyToId: parentId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao responder.");
      } else {
        toast.success("Resposta publicada!");
        window.dispatchEvent(new Event('missoes:atualizadas'));
        if (data.premiosMissao?.length) toast.success("Missão concluída! Suas Páginas Literárias foram atualizadas.");
        if (data.avisoMissao) toast.warning(data.avisoMissao);
        setReplyTexto("");
        setReplyToId(null);
        setComentarios((prev) => [data, ...prev]);
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setEnviando(false);
    }
  };

  const curtir = async (comentarioId: string) => {
    setSavingLike(comentarioId);
    try {
      const res = await fetch("/api/comentarios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: comentarioId, action: "like" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao curtir.");
      } else {
        window.dispatchEvent(new Event('missoes:atualizadas'));
        setComentarios((prev) =>
          prev.map((c) =>
            c.id === comentarioId ? { ...c, likes: data.likes, curtiu: data.curtiu } : c
          )
        );
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setSavingLike(null);
    }
  };

  const salvarEdicao = async (comentarioId: string) => {
    if (!editingText.trim()) return toast.error("Digite o texto do comentário.");
    setSavingEdit(true);
    try {
      const res = await fetch("/api/comentarios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: comentarioId, texto: editingText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao editar comentário.");
      } else {
        setComentarios((prev) =>
          prev.map((c) => (c.id === comentarioId ? { ...c, texto: data.texto } : c))
        );
        setEditingId(null);
        setEditingText("");
        toast.success("Comentário atualizado!");
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setSavingEdit(false);
    }
  };

  const isOwner = (c: Comentario) => Boolean(!c.deletedAt && c.autoraEmail && userEmail &&
    c.autoraEmail.trim().toLowerCase() === userEmail.trim().toLowerCase());

  const remover = async (id: string) => {
    if (!window.confirm("Apagar seu comentário? As respostas serão preservadas.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/comentarios?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao apagar comentário.");
      setComentarios((prev) => prev.map((c) => c.id === id
        ? { ...c, autoraNome: "Comentário removido", autoraEmail: null, texto: "", fotoUrl: null, deletedAt: new Date().toISOString() }
        : c));
      setEditingId(null);
      toast.success("Comentário apagado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao apagar comentário.");
    } finally {
      setDeletingId(null);
    }
  };

  const acoes = (c: Comentario) => isOwner(c) && (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => { setEditingId(c.id); setEditingText(c.texto); }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-[#2E6F73]/20 text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
        aria-label="Editar comentário"
        title="Editar comentário"
      >
        <Edit3 size={12} /> Editar
      </button>
      <button
        type="button"
        onClick={() => remover(c.id)}
        disabled={deletingId === c.id}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
        aria-label="Excluir comentário"
        title="Excluir comentário"
      >
        <Trash2 size={12} /> Excluir
      </button>
    </div>
  );

  const editor = (id: string) => (
    <div className="space-y-2 pt-1">
      <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={2}
        className="w-full p-3 rounded-xl bg-white border border-[#2E6F73]/25 text-sm text-[#122D34] outline-none" />
      <div className="flex items-center gap-2 justify-end">
        <button type="button" onClick={() => setEditingId(null)} className="px-3 py-1.5 text-xs font-bold text-[#122D34]/60">Cancelar</button>
        <button type="button" disabled={savingEdit} onClick={() => salvarEdicao(id)}
          className="px-4 py-1.5 rounded-full bg-[#2E6F73] text-white text-xs font-bold">{savingEdit ? "Salvando..." : "Salvar"}</button>
      </div>
    </div>
  );

  const principais = comentarios.filter((c) => !c.replyToId);
  const respostasPorPai = comentarios.reduce<Record<string, Comentario[]>>((acc, c) => {
    if (c.replyToId) {
      if (!acc[c.replyToId]) acc[c.replyToId] = [];
      acc[c.replyToId].push(c);
    }
    return acc;
  }, {});

  const formatData = (val: string | number | Date) => {
    const d = normalizeDateValue(val);
    if (!d) return "";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <section id="comentarios" className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 space-y-8 shadow-[0_14px_40px_rgba(46,111,115,0.06)]">
      <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-[#D5EFED] text-[#2E6F73] flex items-center justify-center">
            <MessageCircle size={17} />
          </span>
          <div>
            <h3 className="text-lg font-extrabold text-[#122D34] tracking-tight">
              Comentários ({comentarios.length})
            </h3>
            <p className="text-xs text-[#122D34]/60">
              Compartilhe suas impressões sobre essa leitura.
            </p>
          </div>
        </div>
      </div>

      {/* Formulário */}
      <form onSubmit={enviar} className="bg-[#F2FAF9] rounded-2xl p-5 border border-[#2E6F73]/12 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome"
            className="px-4 py-3 rounded-xl bg-white border border-[#2E6F73]/15 text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
          />
          <input
            type="text"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva seu comentário sobre o livro ou dica..."
            className="md:col-span-2 px-4 py-3 rounded-xl bg-white border border-[#2E6F73]/15 text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
          />
        </div>
        {apareceNaGaleria && <p className="text-xs text-[#2E6F73]">Fotos deste comentário também aparecem na galeria de Eventos.</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2E6F73] cursor-pointer">
            <ImagePlus size={16} /> {foto ? foto.name : "Adicionar foto (até 10 MB)"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file && file.size > 10 * 1024 * 1024) {
                  toast.error("Imagem muito grande. Use uma imagem com menos de 10 MB.");
                } else {
                  setFoto(file ?? null);
                }
                event.target.value = "";
              }}
            />
          </label>
          {foto && <button type="button" onClick={() => setFoto(null)} className="text-xs text-[#2E6F73]">Remover foto</button>}
          <button
            type="submit"
            disabled={enviando}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2E6F73] hover:bg-[#122D34] text-white text-[11px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-50"
          >
            {enviando ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            Publicar comentário
          </button>
        </div>
      </form>

      {/* Lista de Comentários */}
      {loading ? (
        <div className="py-8 flex items-center justify-center text-sm text-[#122D34]/50 gap-2">
          <Loader2 size={16} className="animate-spin" /> Carregando comentários...
        </div>
      ) : principais.length === 0 ? (
        <p className="text-center py-8 text-sm text-[#122D34]/55">
          Nenhum comentário ainda. Seja a primeira leitora a comentar!
        </p>
      ) : (
        <div className="space-y-4">
          {principais.map((c) => {
            const liked = Boolean(c.curtiu);
            const respostas = respostasPorPai[c.id] || [];

            return (
              <div key={c.id} className="p-5 rounded-2xl bg-[#F2FAF9]/75 border border-[#2E6F73]/12 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#122D34]">{c.autoraNome}</p>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#122D34]/45 font-bold">
                      {formatData(c.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!c.deletedAt && <button
                      type="button"
                      onClick={() => curtir(c.id)}
                      disabled={savingLike === c.id || liked}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                        liked
                          ? "bg-[#86C7C6]/35 border-[#2E6F73]/30 text-[#2E6F73]"
                          : "bg-white border-[#122D34]/10 text-[#122D34]/65 hover:border-[#2E6F73]/30"
                      }`}
                    >
                      <Heart size={12} className={liked ? "fill-[#2E6F73]" : ""} />
                      {c.likes || 0}
                    </button>}
                    {!c.deletedAt && <button
                      type="button"
                      onClick={() => {
                        setReplyToId(replyToId === c.id ? null : c.id);
                        setReplyTexto("");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white border border-[#122D34]/10 text-[#122D34]/70 hover:text-[#2E6F73]"
                    >
                      <Reply size={12} /> Responder
                    </button>}
                    {acoes(c)}
                  </div>
                </div>

                {editingId === c.id ? (
                  editor(c.id)
                ) : (
                  <p className="text-sm leading-relaxed text-[#122D34]/90">{c.texto}</p>
                )}
                {c.fotoUrl && (
                  <a href={c.fotoUrl} target="_blank" rel="noopener noreferrer">
                    <img src={c.fotoUrl} alt={`Foto enviada por ${c.autoraNome}`} className="max-h-72 rounded-xl object-cover" />
                  </a>
                )}

                {!c.deletedAt && replyToId === c.id && (
                  <div className="mt-3 pl-4 border-l-2 border-[#86C7C6] flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={replyTexto}
                      onChange={(e) => setReplyTexto(e.target.value)}
                      placeholder={`Responder a ${c.autoraNome}...`}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#2E6F73]/20 text-sm text-[#122D34] outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => enviarResposta(c.id)}
                        disabled={enviando}
                        className="px-4 py-2 rounded-full bg-[#2E6F73] text-white text-xs font-bold"
                      >
                        Enviar
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyToId(null)}
                        className="p-2 text-[#122D34]/50 hover:text-[#122D34]"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}

                {respostas.length > 0 && (
                  <div className="mt-3 pl-4 border-l-2 border-[#86C7C6]/70 space-y-2.5">
                    {respostas.map((r) => (
                      <div key={r.id} className="bg-white rounded-xl p-3.5 border border-[#2E6F73]/10 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#2E6F73]">{r.autoraNome}</span>
                            <span className="text-[9px] uppercase tracking-[0.14em] text-[#122D34]/45 font-bold">
                              {formatData(r.createdAt)}
                            </span>
                          </div>
                          {acoes(r)}
                        </div>
                        {editingId === r.id ? editor(r.id) : <p className="text-xs md:text-sm text-[#122D34]/85">{r.texto}</p>}
                        {r.fotoUrl && (
                          <a href={r.fotoUrl} target="_blank" rel="noopener noreferrer">
                            <img src={r.fotoUrl} alt={`Foto enviada por ${r.autoraNome}`} className="max-h-72 rounded-xl object-cover" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
