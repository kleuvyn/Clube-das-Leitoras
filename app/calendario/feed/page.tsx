"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { domToPng } from "modern-screenshot";
import {
  BookmarkPlus,
  Download,
  BookOpen,
  Heart,
  Loader2,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CalendarioAppBar } from "@/components/calendario/CalendarioAppBar";
import { CadernoPageHeader } from "@/components/calendario/CadernoPageHeader";
import { HalfRating } from "@/components/calendario/HalfRating";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { planReading } from "@/lib/calendario-api-client";

interface FeedComment {
  id: number;
  user_id?: string | null;
  user_email: string;
  user_name: string;
  user_avatar?: string;
  message: string;
  created_at: string;
}

interface FeedPost {
  id: number;
  user_id?: string | null;
  user_email: string;
  user_name: string;
  user_avatar?: string;
  user_frame?: string;
  book_name: string;
  book_author?: string;
  book_cover?: string;
  post_type: string;
  content: string;
  rating?: number;
  progress_percent?: number;
  current_page?: number;
  total_pages?: number;
  group_tag?: string;
  created_at: string;
  comments: FeedComment[];
  reactions?: Record<string, number>;
  myReactions?: string[];
}

export default function FeedComunidadePage() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"todos" | "conjuntas">("todos");
  const [groupFilter, setGroupFilter] = useState("");
  const [userEmail, setUserEmail] = useState("");

  // Novo post
  const [bookName, setBookName] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState<"progresso" | "resenha" | "citacao">("progresso");
  const [rating, setRating] = useState<number>(4.5);
  const [groupTag, setGroupTag] = useState("");
  const [posting, setPosting] = useState(false);

  // Chat do post selecionado
  const [activePost, setActivePost] = useState<FeedPost | null>(null);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  // Share Card visual
  const [sharePost, setSharePost] = useState<FeedPost | null>(null);
  const shareRef = useRef<HTMLDivElement>(null);

  const loadFeed = async () => {
    try {
      const url =
        filterMode === "conjuntas" && groupFilter
          ? `/api/calendario/feed?groupTag=${encodeURIComponent(groupFilter)}`
          : "/api/calendario/feed";
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const nextPosts: FeedPost[] = data.posts || [];
        setPosts(nextPosts);
        if (activePost) {
          const updated = nextPosts.find((p) => p.id === activePost.id);
          if (updated) setActivePost(updated);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/calendario/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.email && setUserEmail(d.email));
    loadFeed();
  }, [filterMode, groupFilter]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim() || !content.trim()) {
      toast.error("Informe o livro e sua mensagem.");
      return;
    }
    setPosting(true);
    try {
      const res = await fetch("/api/calendario/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookName: bookName.trim(),
          bookAuthor: bookAuthor.trim() || null,
          content: content.trim(),
          postType,
          rating: postType === "resenha" ? rating : null,
          groupTag: groupTag.trim() || null,
        }),
      });
      if (!res.ok) throw new Error();
      setBookName("");
      setBookAuthor("");
      setContent("");
      setGroupTag("");
      toast.success("Atualização publicada no feed do Clube!");
      await loadFeed();
    } catch {
      toast.error("Não foi possível publicar.");
    } finally {
      setPosting(false);
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    setSendingComment(true);
    try {
      const res = await fetch("/api/calendario/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "COMMENT",
          postId: activePost.id,
          message: commentText.trim(),
        }),
      });
      if (!res.ok) throw new Error();
      setCommentText("");
      await loadFeed();
    } catch {
      toast.error("Erro ao enviar mensagem");
    } finally {
      setSendingComment(false);
    }
  };

  const handleReaction = async (post: FeedPost, reaction: string) => {
    try {
      const res = await fetch("/api/calendario/feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REACT", postId: post.id, reaction }),
      });
      if (!res.ok) throw new Error();
      await loadFeed();
    } catch {
      toast.error("Não foi possível registrar sua reação.");
    }
  };

  const handleSaveFromPost = async (post: FeedPost) => {
    if (!userEmail) return;
    try {
      await planReading(
        userEmail,
        post.book_name,
        post.book_author || undefined,
        new Date().toISOString(),
        new Date().getFullYear(),
        new Date().getMonth() + 1,
        post.book_cover || undefined
      );
      toast.success(`"${post.book_name}" salvo na sua lista Quero ler!`);
    } catch {
      toast.error("Não foi possível salvar o livro.");
    }
  };

  const handleDownloadShareCard = async () => {
    if (!shareRef.current) return;
    try {
      const dataUrl = await domToPng(shareRef.current, { scale: 2 });
      const link = document.createElement("a");
      link.download = `clube-leitura-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      toast.success("Imagem gerada para compartilhar!");
    } catch {
      toast.error("Erro ao gerar imagem.");
    }
  };

  const visiblePosts =
    filterMode === "conjuntas" ? posts.filter((p) => Boolean(p.group_tag)) : posts;

  return (
    <div className="caderno-route papel-amassado-bg min-h-screen pb-24 text-[#122D34]">
      <CadernoPageHeader
        eyebrow="CADERNO DE LEITURAS · COMUNIDADE"
        title="Roda de leitura"
        description="Converse sobre os livros, participe de leituras conjuntas e compartilhe suas impressões com outras leitoras."
      />

      <CalendarioAppBar />

      <div className="mx-auto max-w-5xl px-4 space-y-6">
        {/* Filtros Feed Geral x Leituras Conjuntas */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 rounded-full bg-white p-1 border border-[#2E6F73]/15">
            <button
              type="button"
              onClick={() => setFilterMode("todos")}
              className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                filterMode === "todos" ? "bg-[#2E6F73] text-white" : "text-[#122D34]/70"
              }`}
            >
              Feed Geral
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("conjuntas")}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold ${
                filterMode === "conjuntas" ? "bg-[#C88196] text-white" : "text-[#122D34]/70"
              }`}
            >
              <Users size={13} /> Leituras Conjuntas
            </button>
          </div>

          {filterMode === "conjuntas" && (
            <Input
              placeholder="Filtrar tag do grupo (ex: #LivroDoMes)"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-64 h-9 rounded-full text-xs"
            />
          )}
        </div>

        {/* Publicar atualização */}
        <form
          onSubmit={handlePublish}
          className="rounded-3xl border border-[rgba(18,45,52,0.12)] bg-white p-5 sm:p-6 shadow-[0_14px_40px_rgba(46,111,115,0.06)] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-[#C88196] flex items-center gap-2">
              <Sparkles size={16} /> Compartilhar leitura
            </h2>
            <div className="flex gap-1.5 text-xs font-bold">
              {[
                { id: "progresso", label: "Progresso" },
                { id: "resenha", label: "Resenha" },
                { id: "citacao", label: "Citação" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPostType(t.id as any)}
                  className={`rounded-full px-3 py-1 ${
                    postType === t.id ? "bg-[#86C7C6] text-white" : "bg-[#F2FAF9] text-[#2E6F73]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input placeholder="Nome do livro" value={bookName} onChange={(e) => setBookName(e.target.value)} required />
            <Input placeholder="Autor(a) (opcional)" value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} />
            <Input placeholder="Leitura conjunta (ex: #LivroDoMes)" value={groupTag} onChange={(e) => setGroupTag(e.target.value)} />
          </div>

          {postType === "resenha" && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[#2E6F73]">Sua nota:</span>
              <HalfRating value={rating} onChange={setRating} />
            </div>
          )}

          <textarea
            rows={3}
            placeholder="O que você está achando desse capítulo, citação marcante ou resenha?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-2xl border border-[#2E6F73]/20 p-3 text-sm"
            required
          />

          <div className="flex justify-end">
            <Button type="submit" disabled={posting} className="rounded-full bg-[#2E6F73] text-white px-6">
              {posting ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Send size={14} className="mr-2" />}
              Publicar no feed
            </Button>
          </div>
        </form>

        {/* Lista corrida de atualizações */}
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-[#2E6F73]" />
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center text-sm text-[#122D34]/65 border border-[rgba(18,45,52,0.12)]">
            Nenhuma atualização ainda. Seja a primeira leitora a comentar sua leitura!
          </div>
        ) : (
          <div className="space-y-4">
            {visiblePosts.map((post) => (
              <article
                key={post.id}
                className="rounded-3xl border border-[rgba(18,45,52,0.12)] bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {post.user_id ? (
                      <Link
                        href={`/leitoras/${post.user_id}`}
                        title={`Ver perfil de ${post.user_name}`}
                        className="group flex items-center gap-3"
                      >
                        <div
                          className={`h-11 w-11 rounded-full overflow-hidden flex items-center justify-center font-extrabold text-sm bg-[#D5EFED] text-[#2E6F73] ${
                            post.user_frame === "duna" ? "ring-2 ring-amber-600 ring-offset-2" : ""
                          }`}
                        >
                          {post.user_avatar ? (
                            <img src={post.user_avatar} alt={post.user_name} className="h-full w-full object-cover" />
                          ) : (
                            post.user_name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-[#122D34] group-hover:text-[#2E6F73] group-hover:underline">
                            {post.user_name}
                          </p>
                          <p className="text-[11px] text-[#2E6F73] font-bold">
                            {post.book_name}
                            {post.group_tag ? ` · ${post.group_tag}` : ""}
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <>
                        <div
                          className={`h-11 w-11 rounded-full overflow-hidden flex items-center justify-center font-extrabold text-sm bg-[#D5EFED] text-[#2E6F73] ${
                            post.user_frame === "duna" ? "ring-2 ring-amber-600 ring-offset-2" : ""
                          }`}
                        >
                          {post.user_avatar ? (
                            <img src={post.user_avatar} alt={post.user_name} className="h-full w-full object-cover" />
                          ) : (
                            post.user_name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-[#122D34]">{post.user_name}</p>
                          <p className="text-[11px] text-[#2E6F73] font-bold">
                            {post.book_name}
                            {post.group_tag ? ` · ${post.group_tag}` : ""}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSaveFromPost(post)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F2FAF9] px-3 py-1.5 text-[11px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
                      title="Salvar este livro na minha lista Quero ler"
                    >
                      <BookmarkPlus size={13} /> Salvar livro
                    </button>
                    <button
                      type="button"
                      onClick={() => setSharePost(post)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F2FAF9] px-3 py-1.5 text-[11px] font-bold text-[#C88196] hover:bg-[#D5EFED]"
                      title="Gerar imagem para redes sociais"
                    >
                      <Share2 size={13} /> Card
                    </button>
                  </div>
                </div>

                {post.rating ? <HalfRating value={Number(post.rating)} size={15} /> : null}
                <p className="text-sm leading-relaxed text-[#122D34]/90 whitespace-pre-line">{post.content}</p>

                <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3">
                  {[
                    { id: "heart", label: "Amei", icon: Heart },
                    { id: "clap", label: "Que lindo", icon: ThumbsUp },
                    { id: "book", label: "Na minha lista", icon: BookOpen },
                    { id: "sparkle", label: "Me inspirou", icon: Sparkles },
                  ].map((reaction) => {
                    const Icon = reaction.icon;
                    const active = (post.myReactions || []).includes(reaction.id);
                    const count = Number(post.reactions?.[reaction.id] || 0);
                    return (
                      <button
                        key={reaction.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleReaction(post, reaction.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                          active
                            ? "border-[#C88196]/45 bg-[#C88196]/12 text-[#9B536A]"
                            : "border-[#2E6F73]/15 bg-[#F8F5EE] text-[#2E6F73] hover:bg-[#D5EFED]/65"
                        }`}
                        title={reaction.label}
                      >
                        <Icon size={13} fill={active && reaction.id === "heart" ? "currentColor" : "none"} />
                        <span>{count || reaction.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setActivePost(post)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2E6F73] hover:underline"
                  >
                    <MessageCircle size={14} />
                    Abrir conversa ({post.comments?.length || 0})
                  </button>
                  <span className="text-[10px] opacity-55">
                    {new Date(post.created_at).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Chat / Conversa da Leitura */}
      {activePost && (
        <div className="fixed inset-0 z-200 flex items-end sm:items-center justify-center bg-[#122D34]/45 backdrop-blur-xs sm:p-4">
          <div className="flex h-[82vh] w-full max-w-lg flex-col rounded-t-[2rem] sm:rounded-3xl bg-[#F2FAF9] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between bg-[#86C7C6] px-5 py-4 text-white">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">Conversa sobre</p>
                <h3 className="text-base font-extrabold truncate text-white">{activePost.book_name}</h3>
              </div>
              <button type="button" onClick={() => setActivePost(null)} className="rounded-full bg-white/20 p-1.5">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="rounded-2xl bg-white p-3.5 text-sm shadow-xs border border-[#2E6F73]/10">
                <p className="text-xs font-extrabold text-[#C88196] mb-1">{activePost.user_name}</p>
                <p>{activePost.content}</p>
              </div>

              {(activePost.comments || []).map((c) => {
                const isMe = userEmail && c.user_email.toLowerCase() === userEmail.toLowerCase();
                return (
                  <div key={c.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                        isMe ? "bg-[#2E6F73] text-white" : "bg-white text-[#122D34]"
                      }`}
                    >
                      <p className={`font-bold text-[10px] mb-0.5 ${isMe ? "text-white/75" : "text-[#C88196]"}`}>
                        {c.user_id ? (
                          <Link href={`/leitoras/${c.user_id}`} className="hover:underline">
                            {c.user_name}
                          </Link>
                        ) : (
                          c.user_name
                        )}
                      </p>
                      <p>{c.message}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSendComment} className="flex items-center gap-2 border-t border-black/10 bg-white p-3">
              <Input
                placeholder="Escreva na conversa..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 rounded-full"
              />
              <Button type="submit" disabled={sendingComment} className="rounded-full bg-[#2E6F73] text-white px-4">
                <Send size={15} />
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Compartilhamento Visual */}
      {sharePost && (
        <div className="fixed inset-0 z-200 flex items-center justify-center bg-[#122D34]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm space-y-4">
            <div
              ref={shareRef}
              className="rounded-3xl bg-[#86C7C6] p-6 text-[#122D34] shadow-2xl relative overflow-hidden"
              style={{
                backgroundImage: "url('https://www.transparenttextures.com/patterns/natural-paper.png')",
              }}
            >
              <div className="rounded-2xl bg-white/95 p-5 space-y-3 shadow-sm">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                  Clube das Leitoras · Diário
                </p>
                <h3 className="text-xl font-extrabold text-[#C88196] leading-tight">{sharePost.book_name}</h3>
                {sharePost.rating ? <HalfRating value={Number(sharePost.rating)} size={16} /> : null}
                <p className="text-xs leading-relaxed text-[#122D34]/85">“{sharePost.content}”</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73] pt-2 border-t border-black/10">
                  por {sharePost.user_name}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" onClick={handleDownloadShareCard} className="flex-1 rounded-full bg-[#2E6F73] text-white">
                <Download size={15} className="mr-2" /> Baixar imagem
              </Button>
              <Button type="button" variant="outline" onClick={() => setSharePost(null)} className="rounded-full bg-white">
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
