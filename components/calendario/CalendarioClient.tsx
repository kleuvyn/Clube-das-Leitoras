"use client";

import { useState, useMemo, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronLeft, ChevronRight, BookOpen, Dices, Palette, TrendingUp, Sparkles, Calendar as CalendarIcon } from "lucide-react";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { toast } from "sonner";
import { CalendarioAppBar } from "@/components/calendario/CalendarioAppBar";
import { TbrJarDialog } from "@/components/calendario/TbrJarDialog";
import { ProgressModal } from "@/components/calendario/ProgressModal";
import { getReadingData, getReadingSummary, saveReadingDay, updateUserGoal } from "@/lib/calendario-api-client";

const MonthCalendar = dynamic(
  () => import("@/components/calendario/month-calendar").then((mod) => mod.MonthCalendar),
  {
    ssr: false,
    loading: () => <div className="p-10 text-center opacity-70">Carregando calendário...</div>,
  }
);

const MonthReview = dynamic(
  () => import("@/components/calendario/month-review").then((mod) => mod.MonthReview),
  {
    ssr: false,
    loading: () => <div className="p-10 text-center opacity-70">Carregando resumo...</div>,
  }
);

export interface CalendarioSummary {
  userGoal: number;
  totalReadThisYear: number;
  readingNowThisYear: number;
  plannedThisYear: number;
}

interface CalendarioClientProps {
  userEmail: string;
  userName: string;
  currentYear: number;
  initialSummary?: CalendarioSummary;
  initialReadings?: any[];
}

export function CalendarioClient({
  userEmail,
  userName,
  currentYear,
  initialSummary,
  initialReadings = [],
}: CalendarioClientProps) {
  const [summary, setSummary] = useState<CalendarioSummary | null>(initialSummary ?? null);
  const [goalInput, setGoalInput] = useState<number>(initialSummary?.userGoal ?? 12);
  const [isGoalEditing, setIsGoalEditing] = useState(false);
  const [isGoalSaving, setIsGoalSaving] = useState(false);
  const [isSummaryLoading, setIsSummaryLoading] = useState(!initialSummary);
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth());
  const [showBack, setShowBack] = useState(false);
  const [direction, setDirection] = useState(0);
  const [tbrOpen, setTbrOpen] = useState(false);
  const [progressBook, setProgressBook] = useState<any | null>(null);
  const [paginometroTotal, setPaginometroTotal] = useState(0);
  const [totalBooksRead, setTotalBooksRead] = useState(0);
  const [yearlyPagesLogged, setYearlyPagesLogged] = useState(0);
  const [appTheme, setAppTheme] = useState<"aqua" | "duna" | "papel">("papel");
  const [avatarFrame, setAvatarFrame] = useState<"none" | "duna">("none");
  const [showThemePicker, setShowThemePicker] = useState(false);

  useEffect(() => {
    if (userEmail === "demo@clubedasleitoras.local") {
      const finished = (initialReadings || [])
        .filter((r: any) => String(r.status || "").toLowerCase().trim() === "lido" || Boolean(r.end_date));
      const total = finished.reduce((sum: number, r: any) => sum + (Number(r.total_pages) || 0), 0);
      const yearly = finished
        .filter((r: any) => Number(r.year) === currentYear || String(r.end_date || "").startsWith(String(currentYear)))
        .reduce((sum: number, r: any) => sum + (Number(r.total_pages) || 0), 0);
      setPaginometroTotal(total);
      setTotalBooksRead(finished.length);
      setYearlyPagesLogged(yearly);
      return;
    }
    fetch(`/api/calendario/progress?year=${currentYear}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setPaginometroTotal(Number(d.totalPagesLogged || 0));
        setTotalBooksRead(Number(d.totalBooksRead || 0));
        setYearlyPagesLogged(Number(d.yearlyPagesLogged || 0));
        if (d.settings?.app_theme) setAppTheme(d.settings.app_theme === "aqua" ? "papel" : d.settings.app_theme);
        if (d.settings?.avatar_frame) setAvatarFrame(d.settings.avatar_frame);
      })
      .catch(() => {});
  }, [currentYear, userEmail, initialReadings]);

  const handleSaveAppearance = async (nextTheme: "aqua" | "duna" | "papel", nextFrame: "none" | "duna") => {
    setAppTheme(nextTheme);
    setAvatarFrame(nextFrame);
    await fetch("/api/calendario/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SET_PREFERENCES", appTheme: nextTheme, avatarFrame: nextFrame }),
    }).catch(() => {});
    toast.success("Visual do app atualizado!");
  };

  const theme = {
    primary: "#2E6F73",
    bg: "#F2FAF9",
    text: "#122D34",
    card: "#FFFFFF",
  };

  useEffect(() => {
    if (!userEmail || summary) return;
    let active = true;
    setIsSummaryLoading(true);

    getReadingSummary(userEmail, currentYear)
      .then((data) => {
        if (active) {
          setSummary(data);
          setGoalInput(data.userGoal);
        }
      })
      .catch(() => {
        if (active) {
          setSummary({ userGoal: 12, totalReadThisYear: 0, readingNowThisYear: 0, plannedThisYear: 0 });
        }
      })
      .finally(() => {
        if (active) setIsSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userEmail, currentYear, summary]);

  const handleSaveGoal = async () => {
    if (!userEmail) return;
    const sanitizedGoal = Math.max(1, Math.round(goalInput));
    setIsGoalSaving(true);
    try {
      await updateUserGoal(userEmail, sanitizedGoal, currentYear);
      setSummary((prev) =>
        prev
          ? { ...prev, userGoal: sanitizedGoal }
          : { userGoal: sanitizedGoal, totalReadThisYear: 0, readingNowThisYear: 0, plannedThisYear: 0 }
      );
      setIsGoalEditing(false);
      setGoalInput(sanitizedGoal);
      toast.success("Meta atualizada!");
    } catch {
      toast.error("Não foi possível salvar a meta");
    } finally {
      setIsGoalSaving(false);
    }
  };

  const handlePrevMonth = () => {
    setDirection(-1);
    setCurrentMonth((value) => (value === 0 ? 11 : value - 1));
  };

  const handleNextMonth = () => {
    setDirection(1);
    setCurrentMonth((value) => (value === 11 ? 0 : value + 1));
  };

  const onDragEnd = (_event: any, info: PanInfo) => {
    const swipeThreshold = 50;
    if (info.offset.x > swipeThreshold) handlePrevMonth();
    else if (info.offset.x < -swipeThreshold) handleNextMonth();
  };

  const myBooksGoal = summary?.userGoal ?? 12;
  const totalReadThisYear = summary?.totalReadThisYear ?? 0;
  const progressPercent = Math.min(Math.round((totalReadThisYear / myBooksGoal) * 100), 100) || 0;

  const months = useMemo(() => {
    const isLeapYear = (currentYear % 4 === 0 && currentYear % 100 !== 0) || currentYear % 400 === 0;
    return [
      { name: "Janeiro", days: 31 },
      { name: "Fevereiro", days: isLeapYear ? 29 : 28 },
      { name: "Março", days: 31 },
      { name: "Abril", days: 30 },
      { name: "Maio", days: 31 },
      { name: "Junho", days: 30 },
      { name: "Julho", days: 31 },
      { name: "Agosto", days: 31 },
      { name: "Setembro", days: 30 },
      { name: "Outubro", days: 31 },
      { name: "Novembro", days: 30 },
      { name: "Dezembro", days: 31 },
    ];
  }, [currentYear]);

  const firstName = userName?.trim() ? userName.trim().split(" ")[0] : "Leitora";

  const [shelfBooks, setShelfBooks] = useState<any[]>(initialReadings || []);

  useEffect(() => {
    if (!tbrOpen || !userEmail || userEmail === "demo@clubedasleitoras.local") return;
    let active = true;
    getReadingData(userEmail, currentYear, false, undefined, undefined, true)
      .then((res: any) => {
        if (!active) return;
        const rows = Array.isArray(res) ? res : res?.data || [];
        setShelfBooks(rows);
      })
      .catch(() => {
        // fallback mantém initialReadings já carregados
      });
    return () => { active = false; };
  }, [tbrOpen, userEmail, currentYear]);

  const plannedCandidates = useMemo(
    () =>
      shelfBooks.filter((r: any) => {
        const status = String(r.status || "").toLowerCase().trim();
        const isFinished =
          Boolean(r.end_date && String(r.end_date).trim() !== "") ||
          ["lido", "lidos", "read", "finished", "concluido", "concluído", "finalizado", "completed"].includes(status);
        const isReading = ["lendo", "reading", "in-progress", "in progress", "em andamento"].includes(status);
        return !isFinished && !isReading;
      }),
    [shelfBooks]
  );

  const readingNowBooks = useMemo(
    () =>
      (initialReadings || []).filter((r: any) =>
        ["lendo", "reading", "in progress", "in-progress", "em andamento", "andamento", "currently reading", "currently-reading"].includes(
          String(r.status || "").toLowerCase().trim()
        )
      ),
    [initialReadings]
  );

  const featuredBook = readingNowBooks[0] || null;
  const featuredPercent = Number(featuredBook?.progress_percent || 0);

  const wrapperStyle =
    appTheme === "duna"
      ? {
          backgroundColor: "#F5EAD7",
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E\"), radial-gradient(circle at 90% 8%, rgba(204, 114, 34, 0.16) 0 10rem, transparent 10.1rem)",
        }
      : undefined;

  return (
    <div
      className={`caderno-route min-h-screen pb-24 text-[#122D34] ${appTheme !== "duna" ? "papel-amassado-bg" : ""}`}
      style={wrapperStyle}
    >
      <header className="mx-auto max-w-5xl px-3 pt-3 sm:px-4 md:px-8 md:pt-4 mb-4">
        <div className="papel-amassado-cover rounded-[1.5rem] px-4 py-4 sm:px-7 sm:py-5 md:rounded-[2rem] md:px-8 md:py-6">
          <div className="relative z-10 grid items-center gap-3 sm:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73] sm:text-[10px]">
                <span className="rounded-full border border-[#2E6F73]/20 bg-white/80 px-3 py-1">Diário à beira-mar · {currentYear}</span>
                <span className="text-[#C88196]">Clube das Leitoras</span>
              </div>
                  <h1 className="!m-0 font-alice text-2xl font-extrabold leading-[0.98] tracking-tight !text-[#122D34] sm:text-3xl md:text-4xl">
                    Caderno de <span className="text-[#C88196]">leituras.</span>
              </h1>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-[#122D34]/75 sm:text-sm">
                Entre ondas e páginas: um refúgio calmo para registrar tudo o que você lê e sente.
              </p>
            </div>

            <div className="flex items-center gap-3 sm:justify-end">
              <div className="hidden h-16 w-px bg-[#2E6F73]/15 sm:block" />
              <div className="min-w-36 rounded-2xl border border-white/90 bg-white/80 px-3.5 py-2.5 shadow-sm backdrop-blur-xs">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#2E6F73]">Bem-vinda a bordo</p>
                <p className="mt-0.5 font-alice text-base font-bold italic text-[#C88196]">{firstName}</p>
                <p className="text-[10px] text-[#122D34]/65">
                  {currentYear}: {totalReadThisYear} livros · {yearlyPagesLogged} pág.
                </p>
                <p className="text-[10px] text-[#122D34]/55">
                  Total geral: {totalBooksRead} livros · {paginometroTotal} pág.
                </p>
              </div>
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center gap-2 border-t border-[#2E6F73]/10 pt-2 text-[10px] font-bold text-[#2E6F73]/85">
            <span className="h-1.5 w-1.5 rounded-full bg-[#86C7C6]" />
            Maré literária: {totalReadThisYear} de {myBooksGoal} livros
            <span className="text-[#122D34]/30">·</span>
            {progressPercent}% da travessia concluída
          </div>
        </div>
      </header>

      <CalendarioAppBar />

      <div className="mx-auto max-w-5xl px-3 sm:px-4 md:px-8 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 papel-amassado-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#D5EFED]/60" />
            <div className="flex items-center justify-between gap-2 mb-4 relative z-10">
              <span className="inline-flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                <BookOpen size={13} /> Lendo agora
              </span>
              <button
                type="button"
                onClick={() => setShowThemePicker((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/15 px-3 py-1 text-[10px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
              >
                <Palette size={11} /> {appTheme === "duna" ? "Duna" : appTheme === "papel" ? "Papel natural" : "Aqua Papel"}
              </button>
            </div>

            {featuredBook ? (
              <div className="flex items-center gap-4 relative z-10">
                <img
                  src={
                    featuredBook.cover_url ||
                    "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=300&auto=format&fit=crop"
                  }
                  alt={featuredBook.book_name}
                  className="h-28 w-20 rounded-xl object-cover shadow-md border border-black/10 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold leading-tight truncate">{featuredBook.book_name}</h2>
                    <p className="text-xs text-[#122D34]/65 truncate">
                      {featuredBook.author_name || featuredBook.author || "Autor(a) não informado"}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#D5EFED] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2E6F73] transition-all"
                        style={{ width: `${Math.min(100, Math.max(4, featuredPercent))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-bold text-[#2E6F73]">
                      <span>{featuredPercent}% concluído</span>
                      {featuredBook.current_page ? <span>pág. {featuredBook.current_page}</span> : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setProgressBook(featuredBook)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6F73] px-4 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#23575b]"
                    >
                      <TrendingUp size={12} /> Atualizar progresso
                    </button>
                    <Link
                      href="/calendario/leitor"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/20 px-3.5 py-1.5 text-[11px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
                    >
                      Abrir no Leitor
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 py-1 relative z-10">
                <div>
                  <h2 className="text-lg font-extrabold">Qual será sua próxima história?</h2>
                  <p className="text-[11px] text-[#122D34]/70 mt-1">
                    Escolha um dia abaixo ou sorteie sua próxima leitura.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTbrOpen(true)}
                  className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#C88196] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:opacity-95"
                >
                  <Dices size={15} /> Sortear leitura
                </button>
              </div>
            )}

            {showThemePicker && (
              <div className="mt-4 pt-3 border-t border-[#2E6F73]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] relative z-10">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "aqua", label: "Papel Aqua" },
                    { id: "papel", label: "Papel de leitura" },
                    { id: "duna", label: "Duna (Areia)" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSaveAppearance(t.id as any, t.id === "duna" ? "duna" : avatarFrame)}
                      className={`rounded-full px-3 py-1 font-bold border ${
                        appTheme === t.id ? "bg-[#2E6F73] text-white border-[#2E6F73]" : "bg-white border-[#2E6F73]/20"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveAppearance(appTheme, avatarFrame === "duna" ? "none" : "duna")}
                  className={`rounded-full px-3 py-1 font-bold border ${
                    avatarFrame === "duna" ? "bg-amber-700 text-white border-amber-700" : "bg-white border-[#2E6F73]/20"
                  }`}
                >
                  {avatarFrame === "duna" ? "Moldura Duna Ativa" : "Moldura Duna"}
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 papel-amassado-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
                  Meta de {currentYear}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-[#2E6F73]">
                    {isSummaryLoading ? "..." : totalReadThisYear}
                  </span>
                  <span className="text-sm font-bold text-[#122D34]/55">/ {myBooksGoal} livros</span>
                </div>
              </div>
              <span className="rounded-full bg-[#D5EFED] px-3 py-1 text-xs font-extrabold text-[#2E6F73]">
                {progressPercent}%
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 rounded-full bg-[#D5EFED] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-[#2E6F73]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#122D34]/65">
                <div className="space-y-0.5">
                  <p>Paginômetro {currentYear}: {yearlyPagesLogged} pág. ({totalReadThisYear} livros)</p>
                  <p className="text-[10px] text-[#122D34]/55">Total de livros lidos: {totalBooksRead} livros · {paginometroTotal} pág.</p>
                </div>
                {!isGoalEditing ? (
                  <button
                    type="button"
                    onClick={() => setIsGoalEditing(true)}
                    className="text-[#2E6F73] underline underline-offset-2"
                  >
                    editar meta
                  </button>
                ) : null}
              </div>
            </div>

            {isGoalEditing ? (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={goalInput}
                  onChange={(e) => setGoalInput(Number(e.target.value) || 1)}
                  className="w-20 rounded-full border border-[#2E6F73]/25 px-3 py-1 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={handleSaveGoal}
                  disabled={isGoalSaving}
                  className="rounded-full bg-[#2E6F73] px-3 py-1 text-[11px] font-bold text-white"
                >
                  {isGoalSaving ? "..." : "Salvar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsGoalEditing(false);
                    setGoalInput(summary?.userGoal ?? 12);
                  }}
                  className="rounded-full border border-[#2E6F73]/20 px-3 py-1 text-[11px] font-bold"
                >
                  cancelar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTbrOpen(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C88196]/15 border border-[#C88196]/35 px-3 py-2 text-xs font-extrabold text-[#9B536A] hover:bg-[#C88196]/25 transition"
                >
                  <Dices size={14} /> Sortear leitura
                </button>
                <button
                  type="button"
                  onClick={() => setShowBack((v) => !v)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/20 px-3 py-2 text-xs font-extrabold text-[#2E6F73] hover:bg-[#D5EFED] transition"
                >
                  {showBack ? <CalendarIcon size={14} /> : <Sparkles size={14} />}
                  {showBack ? "Ver Calendário" : "Resumo do Mês"}
                </button>
              </div>
            )}
          </div>
        </div>

        <section className="papel-amassado-card rounded-3xl sm:rounded-[2rem] p-4 sm:p-5 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(18,45,52,0.1)] pb-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#2E6F73]">
                {showBack ? "resenhas & memórias do mês" : "folha do mês"}
              </p>
              <h3 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-[-0.04em]">
                {months[currentMonth].name} <span className="text-[#2E6F73]/50 text-xl">{currentYear}</span>
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Mês anterior"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E6F73]/20 bg-white text-[#2E6F73] shadow-xs transition hover:bg-[#D5EFED]"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Próximo mês"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E6F73]/20 bg-white text-[#2E6F73] shadow-xs transition hover:bg-[#D5EFED]"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={`${currentYear}-${currentMonth}-${showBack}`}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={onDragEnd}
              initial={{ opacity: 0, x: direction > 0 ? 40 : -40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction > 0 ? -40 : 40 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="cursor-grab active:cursor-grabbing"
            >
              {!showBack ? (
                <MonthCalendar
                  month={months[currentMonth].name}
                  days={months[currentMonth].days}
                  year={currentYear}
                  userEmail={userEmail.toLowerCase()}
                  monthIndex={currentMonth}
                  themePrimary="#2E6F73"
                  initialReadings={initialReadings}
                  initialReadingsLoaded={true}
                />
              ) : (
                <MonthReview
                  month={months[currentMonth].name}
                  userEmail={userEmail.toLowerCase()}
                  monthIndex={currentMonth}
                  year={currentYear}
                  initialReadings={initialReadings}
                  initialReadingsLoaded={true}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      <TbrJarDialog
        open={tbrOpen}
        onClose={() => setTbrOpen(false)}
        candidates={plannedCandidates}
        onStartBook={async (book) => {
          const now = new Date();
          await saveReadingDay(
            userEmail,
            now.getUTCFullYear(),
            now.getUTCMonth() + 1,
            now.getUTCDate(),
            now.toISOString(),
            now.toISOString(),
            book.book_name,
            "START_READING",
            book.cover_url || "",
            book.author_name || "",
            book.genre || "",
            Number(book.total_pages || 0)
          );
          toast.success(`"${book.book_name}" movido para Lendo agora!`);
          window.location.reload();
        }}
      />

      <ProgressModal
        open={Boolean(progressBook)}
        onClose={() => setProgressBook(null)}
        book={progressBook}
        onSaved={() => window.location.reload()}
      />
    </div>
  );
}
