"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileText,
  Loader2,
  MessageCircle,
  Send,
  Trash2,
  Video,
  Youtube,
  Archive,
} from "lucide-react";
import { toast } from "sonner";
import { AquaHeader } from "@/components/AquaHeader";
import { normalizeDateValue } from "@/lib/utils";

interface EncontroLeitura {
  id: string;
  data: string;
  tema: string;
  linkMeet: string | null;
  linkLive: string | null;
  linkDrive: string | null;
  imagem: string | null;
  status: string;
}

interface ReflexaoLobos {
  id: string;
  leituraId: string | null;
  autoraNome: string;
  autoraEmail: string | null;
  texto: string;
  createdAt: string | number | Date;
}

function SecaoReflexoesLobos({
  leituraId,
  temaNome,
}: {
  leituraId: string;
  temaNome: string;
}) {
  const [reflexoes, setReflexoes] = useState<ReflexaoLobos[]>([]);
  const [loadingR, setLoadingR] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [nome, setNome] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const carregar = async () => {
    setLoadingR(true);
    try {
      const res = await fetch(
        `/api/leitura/reflexoes?leituraId=${encodeURIComponent(leituraId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setReflexoes(Array.isArray(data) ? data : []);
    } catch {
      setReflexoes([]);
    } finally {
      setLoadingR(false);
    }
  };

  useEffect(() => {
    carregar();
    const getCookie = (name: string) => {
      const match = document.cookie.match(
        new RegExp("(?:^|; )" + name + "=([^;]*)")
      );
      return match ? decodeURIComponent(match[1]) : null;
    };
    const email = getCookie("clube-user-email");
    const uName = getCookie("clube-user-name");
    if (email) setUserEmail(email);
    if (uName) setNome(uName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leituraId]);

  const isOwner = (r: ReflexaoLobos) => Boolean(
    r.autoraEmail &&
    userEmail &&
    r.autoraEmail.trim().toLowerCase() === userEmail.trim().toLowerCase()
  );

  const salvarEdicao = async (id: string) => {
    if (!editingText.trim()) return toast.error("A reflexão não pode ficar vazia.");
    setSavingEdit(true);
    try {
      const res = await fetch("/api/leitura/reflexoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, texto: editingText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao atualizar reflexão.");
      } else {
        toast.success("Anotação atualizada!");
        setReflexoes((prev) => prev.map((r) => (r.id === id ? { ...r, texto: data.texto } : r)));
        setEditingId(null);
        setEditingText("");
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setSavingEdit(false);
    }
  };

  const excluirReflexao = async (id: string) => {
    if (!window.confirm("Excluir esta anotação?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/leitura/reflexoes?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao excluir anotação.");
      } else {
        toast.success("Anotação excluída!");
        setReflexoes((prev) => prev.filter((r) => r.id !== id));
        if (editingId === id) {
          setEditingId(null);
          setEditingText("");
        }
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setDeletingId(null);
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !texto.trim()) {
      return toast.error("Preencha seu nome e sua reflexão.");
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/leitura/reflexoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leituraId,
          autoraNome: nome.trim(),
          autoraEmail: userEmail || undefined,
          texto: texto.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao publicar reflexão.");
      } else {
        toast.success("Anotação salva no Caderno de Leitura!");
        if (data?.conchinhas?.awarded) {
          toast.success(
            `+${data.conchinhas.pontos} Páginas Literárias pela anotação!`
          );
        }
        setTexto("");
        carregar();
      }
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="mt-5 space-y-5 border-t border-[#2E6F73]/15 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
          Caderno de Reflexões — {temaNome}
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
          Seja a primeira a registrar uma anotação ou trecho marcante deste capítulo.
        </p>
      ) : (
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {reflexoes.map((r) => (
            <div
              key={r.id}
              className="bg-[#F2FAF9] rounded-2xl p-4 md:p-5 border border-[#2E6F73]/12 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#2E6F73] text-white text-xs font-bold flex items-center justify-center">
                    {r.autoraNome.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-xs font-extrabold text-[#122D34]">
                    {r.autoraNome}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {isOwner(r) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(r.id);
                          setEditingText(r.texto);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-[#122D34]"
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => excluirReflexao(r.id)}
                        disabled={deletingId === r.id}
                        className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] hover:text-rose-700 disabled:opacity-40"
                      >
                        <Trash2 size={12} /> Excluir
                      </button>
                    </>
                  )}
                  <span className="text-[11px] text-[#122D34]/45">
                    {normalizeDateValue(r.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </div>
              {editingId === r.id ? (
                <div className="space-y-2.5">
                  <textarea
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    rows={3}
                    className="w-full p-3 bg-white rounded-xl border border-[#2E6F73]/20 text-sm outline-none resize-none text-[#122D34]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => salvarEdicao(r.id)}
                      disabled={savingEdit}
                      className="px-4 py-1.5 rounded-full bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
                    >
                      {savingEdit ? "Salvando..." : "Salvar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingText("");
                      }}
                      className="px-4 py-1.5 rounded-full border border-[#2E6F73]/20 text-[10px] font-bold uppercase tracking-widest text-[#122D34]"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-[#122D34]/85">
                  {r.texto}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={enviar}
        className="space-y-3 bg-[#F2FAF9] rounded-2xl p-5 border border-[#2E6F73]/15"
      >
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Seu nome"
          className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-[#2E6F73]/15 text-[#122D34]"
        />
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escreva sua reflexão, citação favorita ou percepção sobre a leitura..."
          rows={3}
          className="w-full p-3 bg-white rounded-xl text-sm outline-none border border-[#2E6F73]/15 resize-none text-[#122D34]"
        />
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#2E6F73] hover:bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.2em] rounded-full disabled:opacity-40 transition-colors"
        >
          {enviando ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Send size={13} />
          )}
          Salvar no Caderno
        </button>
      </form>
    </div>
  );
}

export default function PaginaLeituraLobos() {
  const [encontros, setEncontros] = useState<EncontroLeitura[]>([]);
  const [encerrados, setEncerrados] = useState<EncontroLeitura[]>([]);
  const [loading, setLoading] = useState(true);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const toggleAberto = (id: string) =>
    setAbertos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch("/api/leitura", { cache: "no-store" });
        const data = await res.json();
        const ativos = Array.isArray(data?.encontros) ? data.encontros : [];
        const passados = Array.isArray(data?.encerrados) ? data.encerrados : [];
        setEncontros(ativos);
        setEncerrados(passados);
        if (ativos[0]?.id) {
          setAbertos(new Set([ativos[0].id]));
        }
      } catch (err) {
        console.error("Erro ao carregar Caderno de Leitura:", err);
      } finally {
        setLoading(false);
      }
    }
    carregar();
  }, []);

  const destaque = encontros[0] || null;
  const outrosAtivos = encontros.slice(1);

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden"
      style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}
    >
      <AquaHeader
        eyebrow="CADERNO DE LEITURA · JORNADA COLETIVA"
        badge="Mulheres que Correm com os Lobos"
        title="Caderno"
        highlight="dos Lobos"
        description="Nosso diário coletivo de leitura guiada: capítulos, materiais de apoio, gravações e reflexões compartilhadas."
      />

      <main className="w-full px-5 md:px-10 lg:px-14 relative z-10 mt-4 space-y-12">
        {loading ? (
          <div className="py-20 text-center text-sm font-semibold text-[#2E6F73]">
            Abrindo o Caderno de Leitura...
          </div>
        ) : !destaque && encerrados.length === 0 ? (
          <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center space-y-3 shadow-sm">
            <BookOpen size={32} className="mx-auto text-[#2E6F73]/60" />
            <h2 className="text-xl font-extrabold text-[#122D34]">
              Nenhum capítulo aberto no momento
            </h2>
            <p className="text-sm text-[#122D34]/70">
              Assim que a curadoria publicar o próximo encontro do Caderno de Leitura, ele aparecerá aqui.
            </p>
          </div>
        ) : (
          <>
            {/* Destaque Principal */}
            {destaque && (
              <article className="bg-white rounded-[2rem] border border-[#2E6F73]/15 overflow-hidden shadow-[0_18px_45px_rgba(46,111,115,0.08)] grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-4 bg-[#E2F3F1] p-6 md:p-8 flex items-center justify-center">
                  {destaque.imagem ? (
                    <img
                      src={destaque.imagem}
                      alt={destaque.tema}
                      className="w-full max-w-[240px] aspect-3/4 object-cover rounded-2xl shadow-lg border border-[#2E6F73]/15"
                    />
                  ) : (
                    <div className="w-full max-w-[240px] aspect-3/4 rounded-2xl bg-[#D5EFED] flex flex-col items-center justify-center p-6 text-center gap-3">
                      <BookOpen size={40} className="text-[#2E6F73]" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                        Leitura Ativa
                      </span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 p-6 md:p-10 space-y-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="px-3.5 py-1 rounded-full bg-[#86C7C6]/45 text-[#122D34] text-[10px] font-bold uppercase tracking-[0.2em]">
                      Capítulo Atual
                    </span>
                    {destaque.data && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F73]">
                        <Calendar size={13} /> {destaque.data}
                      </span>
                    )}
                  </div>

                  <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#122D34]">
                    {destaque.tema}
                  </h2>

                  <div className="flex flex-wrap gap-3 pt-1">
                    {destaque.linkMeet && (
                      <a
                        href={destaque.linkMeet}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-3 bg-[#122D34] hover:bg-[#2E6F73] text-white text-[10px] font-bold uppercase tracking-[0.2em] rounded-full transition-colors"
                      >
                        <Video size={14} /> Entrar no Meet
                      </a>
                    )}
                    {destaque.linkLive && (
                      <a
                        href={destaque.linkLive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-3 bg-rose-50 text-rose-600 border border-rose-200 text-[10px] font-bold uppercase tracking-[0.2em] rounded-full hover:bg-rose-100 transition-colors"
                      >
                        <Youtube size={14} /> Gravação
                      </a>
                    )}
                    {destaque.linkDrive && (
                      <a
                        href={destaque.linkDrive}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-3 bg-[#F2FAF9] text-[#2E6F73] border border-[#2E6F73]/25 text-[10px] font-bold uppercase tracking-[0.2em] rounded-full hover:bg-[#D5EFED] transition-colors"
                      >
                        <Download size={14} /> Material / Drive
                      </a>
                    )}
                  </div>

                  <div>
                    <button
                      onClick={() => toggleAberto(destaque.id)}
                      className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full text-[11px] font-bold uppercase tracking-[0.18em] transition-colors ${
                        abertos.has(destaque.id)
                          ? "bg-[#2E6F73] text-white"
                          : "bg-[#F2FAF9] border border-[#2E6F73]/25 text-[#2E6F73] hover:bg-[#D5EFED]"
                      }`}
                    >
                      <MessageCircle size={14} />
                      {abertos.has(destaque.id)
                        ? "Ocultar Anotações"
                        : "Abrir Anotações (+15 Folhas)"}
                      {abertos.has(destaque.id) ? (
                        <ChevronUp size={14} />
                      ) : (
                        <ChevronDown size={14} />
                      )}
                    </button>

                    {abertos.has(destaque.id) && (
                      <SecaoReflexoesLobos
                        leituraId={destaque.id}
                        temaNome={destaque.tema}
                      />
                    )}
                  </div>
                </div>
              </article>
            )}

            {/* Outros encontros ativos */}
            {outrosAtivos.length > 0 && (
              <section className="space-y-5">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2E6F73] border-b border-[#2E6F73]/15 pb-3">
                  Outros Capítulos em Andamento
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {outrosAtivos.map((enc) => (
                    <article
                      key={enc.id}
                      className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 shadow-sm space-y-4"
                    >
                      <div className="flex items-start gap-4">
                        {enc.imagem && (
                          <img
                            src={enc.imagem}
                            alt={enc.tema}
                            className="w-20 h-28 object-cover rounded-xl shrink-0 bg-[#E2F3F1]"
                          />
                        )}
                        <div className="space-y-2">
                          {enc.data && (
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#D5EFED] text-[#2E6F73]">
                              <Calendar size={11} /> {enc.data}
                            </span>
                          )}
                          <h4 className="text-lg font-extrabold text-[#122D34]">
                            {enc.tema}
                          </h4>
                          <button
                            onClick={() => toggleAberto(enc.id)}
                            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2E6F73]"
                          >
                            <MessageCircle size={12} />
                            {abertos.has(enc.id)
                              ? "Fechar Caderno"
                              : "Abrir Caderno"}
                          </button>
                        </div>
                      </div>
                      {abertos.has(enc.id) && (
                        <SecaoReflexoesLobos
                          leituraId={enc.id}
                          temaNome={enc.tema}
                        />
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Capítulos Anteriores */}
            {encerrados.length > 0 && (
              <section className="space-y-5">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.24em] text-[#2E6F73] border-b border-[#2E6F73]/15 pb-3 flex items-center gap-2">
                  <Archive size={14} /> Capítulos Anteriores
                </h3>
                <div className="space-y-4">
                  {encerrados.map((enc) => (
                    <article
                      key={enc.id}
                      className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 shadow-sm space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          {enc.imagem ? (
                            <img
                              src={enc.imagem}
                              alt={enc.tema}
                              className="w-16 h-22 object-cover rounded-xl shrink-0 bg-[#E2F3F1]"
                            />
                          ) : (
                            <div className="w-16 h-22 rounded-xl bg-[#D5EFED] flex items-center justify-center shrink-0">
                              <FileText size={20} className="text-[#2E6F73]" />
                            </div>
                          )}
                          <div className="space-y-1.5">
                            {enc.data && (
                              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-3 py-0.5 rounded-full bg-[#F2FAF9] text-[#2E6F73]">
                                {enc.data}
                              </span>
                            )}
                            <h4 className="text-xl font-extrabold text-[#122D34]">
                              {enc.tema}
                            </h4>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {enc.linkLive && (
                            <a
                              href={enc.linkLive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-wider"
                            >
                              <Youtube size={12} /> Gravação
                            </a>
                          )}
                          {enc.linkDrive && (
                            <a
                              href={enc.linkDrive}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/25 text-[#2E6F73] text-[10px] font-bold uppercase tracking-wider"
                            >
                              <Download size={12} /> Material
                            </a>
                          )}
                          <button
                            onClick={() => toggleAberto(enc.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D5EFED] text-[#2E6F73] text-[10px] font-bold uppercase tracking-wider"
                          >
                            {abertos.has(enc.id) ? "Fechar" : "Reflexões"}
                          </button>
                        </div>
                      </div>

                      {abertos.has(enc.id) && (
                        <SecaoReflexoesLobos
                          leituraId={enc.id}
                          temaNome={enc.tema}
                        />
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
