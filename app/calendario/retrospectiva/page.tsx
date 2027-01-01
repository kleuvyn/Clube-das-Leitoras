"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { BookOpen, Loader2, Star, ArrowLeft, Instagram, Crown, Calendar, ChevronDown, Zap, Clock, X, FileText, Sparkles, Bookmark, Edit2, Sun, Moon } from "lucide-react"
import { getReadingData } from "@/lib/calendario-api-client"
import { getDemoBooks } from "@/lib/calendario-demo-books"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts"
import { domToPng } from "modern-screenshot"
import { BookFilters, type FilterState } from "@/components/calendario/book-filters"
import { RetrospectivaLoadingSkeleton } from "@/components/calendario/loading-skeletons"
import { motion, AnimatePresence } from "framer-motion"
import { OptimizedBookCover } from "@/components/calendario/optimized-book-cover"
import { EditBookDialog } from "@/components/calendario/edit-book-dialog"
import { CalendarioAppBar } from "@/components/calendario/CalendarioAppBar"
import { CadernoPageHeader } from "@/components/calendario/CadernoPageHeader"

const THEMES = {
  light: {
    primary: '#2E6F73',
    bg: '#F2FAF9',
    text: '#122D34',
    card: '#FFFFFF',
    name: 'Aqua',
    icon: Sun
  },
  dark: {
    primary: '#2E6F73',
    bg: '#F2FAF9',
    text: '#122D34',
    card: '#FFFFFF',
    name: 'Aqua',
    icon: Moon
  },
  purple: {
    primary: '#2E6F73',
    bg: '#F2FAF9',
    text: '#122D34',
    card: '#FFFFFF',
    name: 'Aqua',
    icon: Sparkles
  }
}

type ThemeKey = keyof typeof THEMES

const GENRE_COLORS = ["#ec4899", "#3b82f6", "#a855f7", "#ef4444", "#10b981", "#f59e0b", "#64748b", "#06b6d4"];

const getProxyUrl = (url: string) => {
  const trimmedUrl = url?.trim() || ""
  if (!trimmedUrl) return ""
  if (trimmedUrl.startsWith('data:image/')) return trimmedUrl
  return trimmedUrl.replace(/^http:\/\//i, "https://")
};

export default function RetrospectivaPage() {
  const [session, setSession] = useState<{ user: { email: string; name?: string; image?: string } } | null>(null)
  const [status, setStatus] = useState<"loading" | "authenticated" | "unauthenticated">("loading")
  useEffect(() => {
    const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
    if (isDemo) {
      setSession({ user: { email: 'demo@clubedasleitoras.local', name: 'Leitora Demo' } })
      setStatus("authenticated")
      return
    }
    fetch("/api/calendario/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.email) {
          setSession({ user: { email: data.email, name: data.name, image: data.avatarUrl } })
          setStatus("authenticated")
        } else {
          setStatus("unauthenticated")
        }
      })
      .catch(() => setStatus("unauthenticated"))
  }, [])
  const [allBooks, setAllBooks] = useState<any[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [currentTheme, setCurrentTheme] = useState<ThemeKey>('light')
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    genres: [],
    ratingMin: null,
    sortBy: 'date'
  })
  const [bookToEdit, setBookToEdit] = useState<any>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeletingBook, setIsDeletingBook] = useState(false)
  const [bookToDelete, setBookToDelete] = useState<string | null>(null)
  
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear())
  const [selectedCardOption, setSelectedCardOption] = useState<'retrospectiva' | 'biblioteca' | 'a' | 'b' | 'c' | null>(null)
  
  const isDarkTheme = false
  
  const getThemeCardStyle = () => isDarkTheme
    ? { backgroundColor: 'rgba(30, 41, 59, 0.95)', borderColor: 'rgba(51, 65, 85, 0.8)' }
    : { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: 'rgba(226, 232, 240, 0.8)' }
  
  const yearsAvailable = useMemo(() => {
    const startYear = 2024;
    const now = new Date().getFullYear();
    const years = [];
    for (let i = now; i >= startYear; i--) {
      years.push(i);
    }
    return years;
  }, []);

  const theme = THEMES[currentTheme]
  const isDark = false
  const editorialPalette = {
    bg: theme.bg,
    text: theme.text,
    accent: theme.primary,
    card: theme.card,
    border: isDark ? `${theme.primary}35` : `${theme.primary}22`,
    muted: isDark ? 'rgba(245, 245, 245, 0.72)' : 'rgba(74, 68, 63, 0.65)',
    subtle: isDark ? 'rgba(245, 245, 245, 0.45)' : 'rgba(74, 68, 63, 0.4)',
  }

  const vintageCardStyle = {
    background: editorialPalette.card,
    borderColor: editorialPalette.border,
    boxShadow: '0 8px 24px rgba(74, 68, 63, 0.08)',
  }

  const vintageShelfStyle = {
    background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.96) 0%, rgba(250, 250, 245, 0.96) 100%)',
    borderColor: editorialPalette.border,
  }

  const vintageBookShelfRailStyle = {
    background: 'linear-gradient(90deg, rgba(140, 123, 110, 0.22), rgba(140, 123, 110, 0.12), rgba(140, 123, 110, 0.22))',
    borderColor: 'rgba(140, 123, 110, 0.25)',
  }

  const storyResumoRef = useRef<HTMLDivElement>(null)
  const paginasLivrosRef = useRef<(HTMLDivElement | null)[]>([])
  const cardOptionARef = useRef<HTMLDivElement>(null)
  const cardOptionBRef = useRef<HTMLDivElement>(null)
  const cardOptionCRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function loadData() {
      const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
      if (isDemo) {
        setAllBooks(getDemoBooks(currentYear))
        setLoadingData(false)
        return
      }
      const userEmail = session?.user?.email

      if (status === "authenticated" && userEmail) {
        setLoadingData(true)
        try {
          const [data, profileRes] = await Promise.allSettled([
            getReadingData(userEmail, currentYear, true),
            fetch(`/api/user/update-profile?email=${userEmail}`)
          ])

          if (data.status === 'fulfilled') {
            const booksArray = Array.isArray(data.value) ? data.value : (data.value?.data || [])
            setAllBooks(booksArray)
            setLoadingData(false)
          } else {
            setLoadingData(false)
          }

          if (profileRes.status === 'fulfilled' && profileRes.value.ok) {
            const profileData = await profileRes.value.json()
            if (profileData?.theme && THEMES[profileData.theme as keyof typeof THEMES]) {
              setCurrentTheme(profileData.theme as keyof typeof THEMES)
            }
          }

        } catch (err) { 
          setLoadingData(false)
        } finally { 
          if (status !== "authenticated") {
            setLoadingData(false)
          }
        }
      } else if (status === "unauthenticated") { 
        setLoadingData(false) 
      }
    }
    loadData()
  }, [status, session, currentYear])

  const filteredBooks = useMemo(() => {
    let result = [...allBooks]
    
    if (filters.search) {
      const searchLower = filters.search.toLowerCase()
      result = result.filter(book => 
        book.book_name?.toLowerCase().includes(searchLower) ||
        book.author_name?.toLowerCase().includes(searchLower)
      )
    }
    
    if (filters.genres.length > 0) {
      result = result.filter(book => 
        filters.genres.includes(book.genre?.trim() || "Outros")
      )
    }
    
    if (filters.ratingMin !== null) {
      result = result.filter(book => 
        book.rating && book.rating >= filters.ratingMin!
      )
    }
    
    switch (filters.sortBy) {
      case 'rating':
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0))
        break
      case 'pages':
        result.sort((a, b) => (Number(b.total_pages) || 0) - (Number(a.total_pages) || 0))
        break
      case 'title':
        result.sort((a, b) => (a.book_name || '').localeCompare(b.book_name || ''))
        break
      case 'date':
      default:
        result.sort((a, b) => {
          const dateA = new Date(a.end_date || a.start_date || 0).getTime()
          const dateB = new Date(b.end_date || b.start_date || 0).getTime()
          return dateB - dateA
        })
    }
    
    return result
  }, [allBooks, filters])

  const normalizeStatus = (status: unknown) => {
    const value = String(status || '').trim().toLowerCase()
    return value
  }

  const PLANNED_STATUSES = ['planejado', 'planejados', 'planned', 'planning', 'quero-ler', 'quero ler', 'wishlist', 'desejado']
  const READING_STATUSES = ['lendo', 'reading', 'in progress', 'em andamento', 'andamento']
  const FINISHED_STATUSES = ['lido', 'finished', 'concluido', 'concluído', 'read', 'finalizado']

  const isPlannedStatus = (status: string) => {
    return PLANNED_STATUSES.includes(status)
  }

  const isReadingStatus = (status: string) => {
    return READING_STATUSES.includes(status)
  }

  const isFinishedStatus = (status: string, endDate?: string | null) => {
    return Boolean(endDate) || FINISHED_STATUSES.includes(status)
  }

  const filteredPlannedBooks = useMemo(() => {
    return filteredBooks.filter(b => {
      const status = normalizeStatus(b.status)
      return isPlannedStatus(status)
    })
  }, [filteredBooks])

  const filteredReadingBooks = useMemo(() => {
    return filteredBooks.filter(b => {
      const status = normalizeStatus(b.status)
      return isReadingStatus(status)
    })
  }, [filteredBooks])

  const filteredFinishedBooks = useMemo(() => {
    return filteredBooks.filter(b => {
      const status = normalizeStatus(b.status)
      return isFinishedStatus(status, b.end_date)
    })
  }, [filteredBooks])

  const libraryBooks = useMemo(() => filteredFinishedBooks, [filteredFinishedBooks])

  const availableGenres = useMemo(() => {
    const genres = new Set<string>()
    allBooks.forEach(book => {
      const genre = book.genre?.trim() || "Outros"
      genres.add(genre)
    })
    return Array.from(genres).sort()
  }, [allBooks])

  const handleThemeChange = async (newTheme: keyof typeof THEMES) => {
    setCurrentTheme(newTheme)
    if (session?.user?.email) {
      try {
        await fetch('/api/user/update-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: session.user.email, theme: newTheme })
        })
      } catch (err) { }
    }
  }

  const handleSaveBook = async (data: { newName: string; author: string; pages: number; rating: number; notes: string; cover_url?: string; genre?: string; format?: string; owned?: boolean; startDate?: string; endDate?: string }) => {
    if (!session?.user?.email || !bookToEdit) return
    setIsUpdating(true)
    try {
      await fetch('/api/calendario/reading-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_REVIEW',
          email: session.user.email,
          oldBookName: bookToEdit.book_name,
          bookName: data.newName,
          author: data.author || bookToEdit.author_name || bookToEdit.author || null,
          rating: data.rating,
          coverUrl: data.cover_url || bookToEdit.cover_url || '',
          totalPages: data.pages || bookToEdit.total_pages || 0,
          review: data.notes,
          genre: data.genre || bookToEdit.genre || '',
          format: data.format || bookToEdit.format || 'Físico',
          owned: data.owned !== undefined ? data.owned : bookToEdit.owned || false,
          startDate: data.startDate ?? bookToEdit.start_date ?? bookToEdit.startDate ?? null,
          endDate: data.endDate ?? bookToEdit.end_date ?? bookToEdit.endDate ?? null,
          year: bookToEdit.year || currentYear,
          month: bookToEdit.month || (new Date(bookToEdit.start_date || Date.now()).getMonth() + 1)
        })
      })
      const updatedData: any = await getReadingData(session.user.email, currentYear, true)
      setAllBooks(Array.isArray(updatedData) ? updatedData : (updatedData?.data || []))
      toast.success('Livro atualizado')
    } catch (err) {
      toast.error('Erro ao salvar')
    } finally {
      setIsUpdating(false)
      setEditDialogOpen(false)
      setBookToEdit(null)
    }
  }

  const bookChunks = useMemo(() => {
    const chunks = []
    const limit = libraryBooks.length <= 40 ? 40 : 100
    for (let i = 0; i < libraryBooks.length; i += limit) {
      chunks.push(libraryBooks.slice(i, i + limit))
    }
    return chunks
  }, [libraryBooks])

  const getGridCols = (count: number) => {
    if (count <= 9) return 'grid-cols-3';
    if (count <= 16) return 'grid-cols-4';
    if (count <= 25) return 'grid-cols-5';
    if (count <= 40) return 'grid-cols-6';
    if (count <= 70) return 'grid-cols-8';
    return 'grid-cols-10';
  }

  const getBookSizeStyles = (count: number) => {
    if (count <= 9) return { gap: '16px', minWidth: '100%' }; // 3 colunas - maior
    if (count <= 16) return { gap: '12px', minWidth: '100%' }; // 4 colunas
    if (count <= 25) return { gap: '10px', minWidth: '100%' }; // 5 colunas
    if (count <= 40) return { gap: '8px', minWidth: '100%' }; // 6 colunas
    if (count <= 70) return { gap: '6px', minWidth: '100%' }; // 8 colunas
    return { gap: '4px', minWidth: '100%' }; // 10 colunas - menor
  }

  const handleExportAll = async () => {
    setIsGenerating(true)
    try {
      await new Promise(r => setTimeout(r, 1000));

      const downloadEl = async (el: HTMLElement, fileName: string) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const url = await domToPng(el, {
          scale: 2,
          quality: 0.98,
          backgroundColor: '#F4FCFB',
        });
        const link = document.createElement('a');
        link.download = fileName;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };

      // Se for retrospectiva, exporta só o resumo
      if (selectedCardOption === 'retrospectiva') {
        if (storyResumoRef.current) {
          await downloadEl(storyResumoRef.current, `retrospectiva-${currentYear}.png`);
          toast.success('Story da retrospectiva baixado!');
        }
      }
      // Se for biblioteca, exporta só as páginas de livros
      else if (selectedCardOption === 'biblioteca') {
        let exported = 0;
        for (let i = 0; i < paginasLivrosRef.current.length; i++) {
          const el = paginasLivrosRef.current[i];
          if (el) {
            el.scrollIntoView({ block: 'center' });
            await new Promise(r => setTimeout(r, 350));
            await downloadEl(el, `biblioteca-${i + 1}-${currentYear}.png`);
            exported++;
            await new Promise(r => setTimeout(r, 700));
          }
        }
        if (exported > 0) toast.success(`${exported} ${exported === 1 ? 'story baixado' : 'stories baixados'}!`);
      }
    } catch (err: unknown) {
      console.error("Erro ao gerar exportação:", err)
      toast.error("Não foi possível exportar a imagem. Tente novamente pelo Chrome ou Safari.")
    } finally { 
      setIsGenerating(false); 
    }
  }

  const handleExportCardOption = async () => {
    if (!selectedCardOption || selectedCardOption === 'retrospectiva' || selectedCardOption === 'biblioteca') {
      toast.info('Escolha um formato de Story antes de exportar.')
      return
    }
    setIsGenerating(true)
    try {
      const refs = { a: cardOptionARef, b: cardOptionBRef, c: cardOptionCRef }
      const titles = { a: 'meu-ano-em-livros', b: 'do-calhambaco-ao-flash', c: 'minhas-verdades-literarias' }
      const key = selectedCardOption as 'a' | 'b' | 'c'
      const ref = refs[key]
      const title = titles[key]

      if (ref?.current) {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const url = await domToPng(ref.current, {
          scale: 2,
          quality: 0.98,
          backgroundColor: '#F4FCFB',
        });
        const link = document.createElement('a');
        link.download = `${title}-${currentYear}.png`;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Card exportado com sucesso!');
      } else {
        toast.error('Card não encontrado para exportação. Selecione novamente.');
      }
    } catch (err: unknown) {
      console.error("Erro ao gerar exportação (card):", err)
      toast.error("Não foi possível exportar o card. Tente novamente pelo Chrome ou Safari.")
    } finally { 
      setIsGenerating(false); 
    }
  }

  const genreData = useMemo(() => {
    const counts: Record<string, number> = {}
    allBooks.forEach(b => {
      const g = b.genre?.trim() || "Outros";
      counts[g] = (counts[g] || 0) + 1;
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [allBooks])

  const finishedBooksData = useMemo(() => {
    return allBooks.filter(b => {
      const status = normalizeStatus(b.status)
      return isFinishedStatus(status, b.end_date)
    })
  }, [allBooks])

  const stats = useMemo(() => {
    if (finishedBooksData.length === 0) return null
    const totalPagesYear = finishedBooksData.reduce((acc, b) => acc + (Number(b.total_pages) || 0), 0)
    const topBook = [...finishedBooksData].sort((a, b) => (Number(b.total_pages) || 0) - (Number(a.total_pages) || 0))[0]
    const shortestBook = [...finishedBooksData].filter(b => b.total_pages).sort((a, b) => (Number(a.total_pages) || 0) - (Number(b.total_pages) || 0))[0]
    
    const bestRatedFiveStarBooks = [...finishedBooksData].filter(b => Number(b.rating) === 5)
    const bestRated = bestRatedFiveStarBooks.sort((a, b) => (Number(b.total_pages) || 0) - (Number(a.total_pages) || 0))[0] || null
    const highlightBook = bestRated || topBook
    
    const booksWithDays = allBooks
      .filter(b => b.start_date && b.end_date)
      .map(b => {
        const start = new Date(b.start_date)
        const end = new Date(b.end_date)
        const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
        return { ...b, readingDays: days }
      })
      .filter(b => b.readingDays > 0)
    
    const fastestBook = booksWithDays.length > 0 
      ? [...booksWithDays].sort((a, b) => a.readingDays - b.readingDays)[0]
      : null
    
    const slowestBook = booksWithDays.length > 0
      ? [...booksWithDays].sort((a, b) => b.readingDays - a.readingDays)[0]
      : null
    
    const monthStats: Record<number, { count: number; pages: number }> = {}
    allBooks.forEach(b => {
      if (b.end_date) {
        const month = new Date(b.end_date).getMonth()
        const pages = Number(b.total_pages) || 0
        const existing = monthStats[month] || { count: 0, pages: 0 }
        monthStats[month] = {
          count: existing.count + 1,
          pages: existing.pages + pages,
        }
      }
    })
    const productiveMonthEntry = Object.entries(monthStats).sort((a, b) => b[1].count - a[1].count)[0]
    const monthNames = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
    const productiveMonthName = productiveMonthEntry ? monthNames[Number(productiveMonthEntry[0])] : "—"
    const productiveMonthCount = productiveMonthEntry ? productiveMonthEntry[1].count : 0
    const productiveMonthPages = productiveMonthEntry ? productiveMonthEntry[1].pages : 0
    
    return { 
      totalBooks: finishedBooksData.length, 
      totalPagesYear, 
      topGenre: genreData[0]?.name || "Nenhum", 
      topBook,
      shortestBook,
      bestRated,
      highlightBook,
      fastestBook,
      slowestBook,
      productiveMonthName,
      productiveMonthCount,
      productiveMonthPages,
    }
  }, [allBooks, genreData])

  if (loadingData) return <RetrospectivaLoadingSkeleton />

  return (
    <div className="caderno-route papel-amassado-bg min-h-screen overflow-x-hidden pb-20">
      <CadernoPageHeader
        eyebrow="CADERNO DE LEITURAS · MEMÓRIAS"
        title="Suas memórias de leitura"
        description="Releia seu ano, acompanhe metas e compartilhe as histórias que marcaram você."
        rightContent={
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative flex items-center bg-white/85 border border-[#2E6F73]/20 rounded-full px-4 py-2 shadow-xs">
                <Calendar size={14} className="mr-2 text-[#2E6F73]" />
                <select 
                  value={currentYear} 
                  onChange={(e) => setCurrentYear(Number(e.target.value))}
                  className="appearance-none bg-transparent text-xs font-extrabold pr-6 outline-none cursor-pointer text-[#122D34]"
                >
                  {yearsAvailable.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <ChevronDown size={12} className="absolute right-3 pointer-events-none text-[#2E6F73]" />
              </div>

              <Button 
                onClick={() => {
                  if (!selectedCardOption) {
                    toast.info('Escolha um formato de Story antes de exportar.')
                    return
                  }
                  if (selectedCardOption === 'retrospectiva' || selectedCardOption === 'biblioteca') {
                    handleExportAll()
                  } else {
                    handleExportCardOption()
                  }
                }} 
                disabled={isGenerating || !selectedCardOption || allBooks.length === 0} 
                className="rounded-full bg-[#2E6F73] text-white text-xs font-extrabold px-5 py-2.5 shadow-sm hover:bg-[#23575b] transition-all disabled:opacity-50" 
              >
                {isGenerating ? (
                  <Loader2 className="animate-spin" size={14}/>
                ) : (
                  <>
                    <Instagram size={14} className="mr-2"/> 
                    Exportar {selectedCardOption === 'retrospectiva' ? 'Retrospectiva' : selectedCardOption === 'biblioteca' ? 'Biblioteca' : 'Story'}
                  </>
                )}
              </Button>
            </div>
          }
      />
      <CalendarioAppBar />
      <div className="max-w-5xl mx-auto px-3 sm:px-4 md:px-8 space-y-6">

        {/* Stats Cards - Destaque das métricas principais */}
        {stats && (
          <div className="space-y-4 no-export">
            {/* LINHA 1: Estatísticas de Impacto */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Meta Batida - Total de livros */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex flex-col justify-center h-full">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D5EFED] text-[#2E6F73]">
                      <BookOpen size={14} />
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                      Livros lidos
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight text-[#2E6F73]">
                      {stats.totalBooks}
                    </span>
                    <span className="text-sm font-bold text-[#122D34]/60">
                      {stats.totalBooks === 1 ? 'livro' : 'livros'}
                    </span>
                  </div>
                  <p className="text-xs font-medium mt-1.5 text-[#122D34]/65">
                    concluídos em {currentYear}
                  </p>
                </div>
              </div>

              {/* Páginas de uma Vida - Total de páginas */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex flex-col justify-center h-full">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C88196]/15 text-[#9B536A]">
                      <BookOpen size={14} />
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#9B536A]">
                      Páginas lidas
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight text-[#2E6F73]">
                      {stats.totalPagesYear.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs font-medium mt-1.5 text-[#122D34]/65">
                    páginas exploradas
                  </p>
                </div>
              </div>

              {/* Meu Ritmo Favorito - Gênero mais lido */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex flex-col justify-center h-full">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D5EFED] text-[#2E6F73]">
                      <Sparkles size={14} />
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                      Gênero favorito
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-[#C88196]">
                      {stats.topGenre}
                    </span>
                  </div>
                  <p className="text-xs font-medium mt-1.5 text-[#122D34]/65">
                    o que mais leu no ano
                  </p>
                </div>
              </div>
            </div>

            {/* LINHA 2: Destaques Principais */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Pico de Leitura */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex flex-col justify-center h-full">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D5EFED] text-[#2E6F73]">
                      <Calendar size={14} />
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                      Pico de leitura
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-[#2E6F73]">
                      {stats.productiveMonthName}
                    </span>
                    <span className="text-sm font-bold text-[#122D34]/50">
                      / {currentYear}
                    </span>
                  </div>
                  <p className="text-xs font-medium mt-1.5 text-[#122D34]/65">
                    {stats.productiveMonthCount} {stats.productiveMonthCount === 1 ? 'livro finalizado' : 'livros finalizados'}
                  </p>
                </div>
              </div>

              {/* Favorito do Ano */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-24 rounded-xl overflow-hidden shadow-sm border border-black/10 shrink-0 relative">
                    <OptimizedBookCover
                      src={getProxyUrl(stats.bestRated?.cover_url)}
                      alt={stats.bestRated?.book_name || ""}
                      fill
                      className=""
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Star size={14} className="text-amber-500 fill-amber-500" />
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9B536A]">
                        Favorito do ano
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold line-clamp-2 mb-1 text-[#122D34]">
                      {stats.bestRated?.book_name || "Nenhum 5 estrelas"}
                    </h4>
                    {stats.bestRated && (
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star 
                            key={i} 
                            size={12} 
                            className={i < (stats.bestRated?.rating || 0) ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* O Grande Calhamaço */}
              <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-24 rounded-xl overflow-hidden shadow-sm border border-black/10 shrink-0 relative">
                    <OptimizedBookCover
                      src={getProxyUrl(stats.topBook?.cover_url)}
                      alt={stats.topBook?.book_name || ""}
                      fill
                      className=""
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-2">
                      <BookOpen size={14} className="text-[#2E6F73]" />
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73]">
                        Maior leitura
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold line-clamp-2 mb-1 text-[#122D34]">
                      {stats.topBook?.book_name || "—"}
                    </h4>
                    <p className="text-xs font-medium text-[#122D34]/65">
                      {Number(stats.topBook?.total_pages || 0).toLocaleString()} páginas
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* LINHA 3: Os Extremos */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Pequena Grande Joia */}
              {stats.shortestBook && (
                <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-24 rounded-xl overflow-hidden shadow-sm border border-black/10 shrink-0 relative">
                      <OptimizedBookCover
                        src={getProxyUrl(stats.shortestBook?.cover_url)}
                        alt={stats.shortestBook?.book_name || ""}
                        fill
                        className=""
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-2">
                        <BookOpen size={14} className="text-[#C88196]" />
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9B536A]">
                          Leitura curtinha
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold line-clamp-2 mb-1 text-[#122D34]">
                        {stats.shortestBook?.book_name}
                      </h4>
                      <p className="text-xs font-medium text-[#122D34]/65">
                        {Number(stats.shortestBook?.total_pages || 0).toLocaleString()} páginas
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* A Longa Jornada */}
              {stats.slowestBook && (
                <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-24 rounded-xl overflow-hidden shadow-sm border border-black/10 shrink-0 relative">
                      <OptimizedBookCover
                        src={getProxyUrl(stats.slowestBook?.cover_url)}
                        alt={stats.slowestBook?.book_name || ""}
                        fill
                        className=""
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Clock size={14} className="text-[#2E6F73]" />
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73]">
                          Longa jornada
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold line-clamp-2 mb-1 text-[#122D34]">
                        {stats.slowestBook?.book_name}
                      </h4>
                      <p className="text-xs font-medium text-[#122D34]/65">
                        {stats.slowestBook?.readingDays} {stats.slowestBook?.readingDays === 1 ? 'dia' : 'dias'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Em um Piscar de Olhos */}
              {stats.fastestBook && (
                <div className="papel-amassado-card rounded-3xl p-5 sm:p-6 transition-all hover:shadow-md relative overflow-hidden">
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-24 rounded-xl overflow-hidden shadow-sm border border-black/10 shrink-0 relative">
                      <OptimizedBookCover
                        src={getProxyUrl(stats.fastestBook?.cover_url)}
                        alt={stats.fastestBook?.book_name || ""}
                        fill
                        className=""
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-2">
                        <Zap size={14} className="text-[#2E6F73] fill-[#2E6F73]" />
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73]">
                          Leitura mais rápida
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold line-clamp-2 mb-1 text-[#122D34]">
                        {stats.fastestBook?.book_name}
                      </h4>
                      <p className="text-xs font-medium text-[#122D34]/65">
                        {stats.fastestBook?.readingDays} {stats.fastestBook?.readingDays === 1 ? 'dia' : 'dias'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Botão inicial para escolher formato - Aparece quando nada está selecionado */}
        {stats && !selectedCardOption && (
          <div className="papel-amassado-card p-6 sm:p-8 rounded-3xl transition-all no-export text-center relative overflow-hidden">
            <div className="relative z-10 space-y-5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D5EFED] text-[#2E6F73]">
                <Instagram size={24} />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-[#C88196]">
                  Escolha como compartilhar
                </h3>
                <p className="text-xs sm:text-sm text-[#122D34]/65 max-w-md mx-auto mt-1">
                  Gere cards personalizados das suas leituras de {currentYear}
                </p>
              </div>
              
              {/* Seção Stories Completos */}
              <div className="space-y-2.5">
                <h4 className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                  Stories completos
                </h4>
                <div className="flex gap-2 justify-center flex-wrap">
                  <button
                    onClick={() => setSelectedCardOption('retrospectiva')}
                    className="rounded-full bg-[#2E6F73] px-5 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#23575b]"
                  >
                    Resumo do ano
                  </button>
                  <button
                    onClick={() => setSelectedCardOption('biblioteca')}
                    className="rounded-full border border-[#2E6F73]/20 bg-white px-5 py-2.5 text-xs font-extrabold text-[#122D34] transition hover:bg-[#D5EFED]/60"
                  >
                    Biblioteca completa
                  </button>
                </div>
              </div>

              {/* Seção Cards Rápidos */}
              <div className="space-y-2.5 pt-2 border-t border-[#122D34]/10">
                <h4 className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#9B536A]">
                  Cards rápidos
                </h4>
                <div className="flex gap-2 justify-center flex-wrap">
                  <button
                    onClick={() => setSelectedCardOption('a')}
                    className="rounded-full border border-[#C88196]/35 bg-[#C88196]/10 px-4 py-2 text-xs font-extrabold text-[#9B536A] transition hover:bg-[#C88196]/20"
                  >
                    Meu ano em livros
                  </button>
                  <button
                    onClick={() => setSelectedCardOption('b')}
                    className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-2 text-xs font-extrabold text-[#2E6F73] transition hover:bg-[#D5EFED]"
                  >
                    Maior à mais rápida
                  </button>
                  <button
                    onClick={() => setSelectedCardOption('c')}
                    className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-2 text-xs font-extrabold text-[#2E6F73] transition hover:bg-[#D5EFED]"
                  >
                    Verdades literárias
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Seletor de Stories para Instagram - Só aparece quando algo está selecionado */}
        {stats && selectedCardOption && (
          <div className="papel-amassado-card p-5 sm:p-6 rounded-3xl transition-all no-export relative overflow-hidden">
            <button 
              onClick={() => setSelectedCardOption(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-[#F2FAF9] text-[#122D34]/70 hover:bg-[#D5EFED]"
              title="Escolher outro formato"
            >
              <X size={16} />
            </button>
            
            <h3 className="text-lg font-extrabold text-[#C88196] mb-1 text-center">
              Compartilhar no Instagram
            </h3>
            <p className="text-xs text-[#122D34]/65 text-center mb-4">
              {selectedCardOption === 'retrospectiva' && 'Story completo com estatísticas do ano'}
              {selectedCardOption === 'biblioteca' && 'Stories com as capas dos livros lidos'}
              {selectedCardOption === 'a' && 'Card rápido com suas principais métricas'}
              {selectedCardOption === 'b' && 'Card com os extremos de leitura'}
              {selectedCardOption === 'c' && 'Card com suas verdades literárias'}
            </p>
            
            <div className="flex flex-wrap gap-2 justify-center">
              {[
                { id: 'retrospectiva', label: 'Resumo do ano' },
                { id: 'biblioteca', label: 'Biblioteca' },
                { id: 'a', label: 'Meu ano em livros' },
                { id: 'b', label: 'Maior à mais rápida' },
                { id: 'c', label: 'Verdades literárias' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setSelectedCardOption(opt.id as any)}
                  className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                    selectedCardOption === opt.id
                      ? 'bg-[#2E6F73] text-white shadow-xs'
                      : 'bg-white border border-[#2E6F73]/20 text-[#122D34] hover:bg-[#D5EFED]/60'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Card A — Mar do Clube das Leitoras */}
        {stats && selectedCardOption === 'a' && (
          <div 
            ref={cardOptionARef}
            style={{
              width: '400px',
              minHeight: '710px',
              background: 'linear-gradient(175deg, #F6FCFB 0%, #D9F1F0 42%, #86C7C6 80%, #2E6F73 100%)',
              margin: '0 auto',
            }}
            className="px-7 pt-7 pb-6 flex flex-col rounded-[2.5rem] shadow-[0_24px_55px_rgba(18,45,52,0.18)] relative border border-white/80 shrink-0 overflow-hidden"
          >
            <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute top-0 left-0 w-full h-24 opacity-60" aria-hidden="true">
              <path d="M0,45 C90,90 190,10 300,55 C345,73 375,65 400,50 L400,0 L0,0 Z" fill="#FFFFFF" />
            </svg>
            <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 w-full h-28" aria-hidden="true">
              <path d="M0,65 C80,25 180,105 290,55 C340,32 375,45 400,60 L400,140 L0,140 Z" fill="#1F565A" fillOpacity="0.45" />
              <path d="M0,92 C110,55 230,122 400,78 L400,140 L0,140 Z" fill="#123C40" fillOpacity="0.55" />
            </svg>
            <div className="pointer-events-none absolute top-24 right-6 h-12 w-12 rounded-full border border-white/60 bg-white/25" />
            <div className="pointer-events-none absolute top-36 left-5 h-5 w-5 rounded-full border border-white/70 bg-white/30" />

            <div className="flex flex-col flex-1 relative z-10">
              <div className="text-center mb-6 pt-2">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-[#2E6F73]/20 shadow-xs mb-3">
                  <span className="h-2 w-2 rounded-full bg-[#C88196]" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">Meu Ano em Livros</p>
                </div>
                <h1 className="text-5xl font-black tracking-tighter text-[#122D34]">{currentYear}</h1>
                <p className="mt-1 text-xs font-serif italic text-[#2E6F73]">Ondas de histórias que marcaram o meu ano</p>
              </div>

              <div className="space-y-3.5 flex-1">
                <div className="rounded-3xl p-5 bg-white/92 border border-white shadow-[0_12px_28px_rgba(46,111,115,0.12)] flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]/75 mb-1">Livros Lidos</p>
                    <p className="text-5xl font-black tracking-tight text-[#2E6F73]">{stats.totalBooks}</p>
                  </div>
                  <div className="h-14 w-14 rounded-2xl bg-[#D5EFED] flex items-center justify-center border border-[#86C7C6]/50">
                    <BookOpen size={26} className="text-[#2E6F73]" strokeWidth={2.2} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-3xl p-4 bg-white/90 border border-white shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73]/70 mb-1">Páginas</p>
                    <p className="text-2xl font-black text-[#122D34]">{stats.totalPagesYear.toLocaleString()}</p>
                  </div>
                  <div className="rounded-3xl p-4 bg-white/90 border border-white shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C88196] mb-1">Gênero</p>
                    <p className="text-base font-extrabold text-[#122D34] line-clamp-2 leading-tight">{stats.topGenre}</p>
                  </div>
                </div>

                {stats.bestRated && (
                  <div className="rounded-3xl p-5 bg-[#FFF9F4]/95 border border-[#C88196]/25 shadow-sm">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Star size={14} className="text-[#C88196] fill-[#C88196]" />
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#9B536A]">Pérola Favorita</p>
                    </div>
                    <p className="text-lg font-extrabold text-[#122D34] leading-snug line-clamp-2">{stats.bestRated.book_name}</p>
                    <p className="text-xs font-serif italic text-[#122D34]/65 mt-0.5">{stats.bestRated.author_name || stats.bestRated.author || 'Clube das Leitoras'}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-3 flex items-center justify-center gap-2.5 text-white">
                <img src="/logo-clube-leitoras.png" alt="Logo Clube das Leitoras" className="h-7 w-7 rounded-full object-contain bg-white/95 p-0.5 shadow-sm" />
                <div className="text-left leading-tight">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]">Clube das Leitoras</p>
                  <p className="text-[9px] text-white/80 font-serif italic">Caderno de Leituras</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Card B — Do Calhamaço ao Flash (Mar) */}
        {stats && selectedCardOption === 'b' && (
          <div 
            ref={cardOptionBRef}
            style={{
              width: '400px',
              minHeight: '710px',
              background: 'linear-gradient(175deg, #F6FCFB 0%, #CEEBE9 40%, #72B9B9 78%, #255F63 100%)',
              margin: '0 auto',
            }}
            className="px-7 pt-7 pb-6 flex flex-col rounded-[2.5rem] shadow-[0_24px_55px_rgba(18,45,52,0.18)] relative border border-white/80 shrink-0 overflow-hidden"
          >
            <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute top-0 left-0 w-full h-24 opacity-60" aria-hidden="true">
              <path d="M0,55 C120,10 260,95 400,40 L400,0 L0,0 Z" fill="#FFFFFF" />
            </svg>
            <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 w-full h-28" aria-hidden="true">
              <path d="M0,72 C100,32 220,112 400,52 L400,140 L0,140 Z" fill="#17474B" fillOpacity="0.48" />
              <path d="M0,98 C130,62 250,124 400,82 L400,140 L0,140 Z" fill="#0F3539" fillOpacity="0.58" />
            </svg>
            <div className="pointer-events-none absolute top-28 right-5 h-10 w-10 rounded-full border border-white/60 bg-white/25" />

            <div className="flex flex-col flex-1 relative z-10">
              <div className="text-center mb-6 pt-2">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-[#2E6F73]/20 shadow-xs mb-3">
                  <Zap size={12} className="text-[#2E6F73]" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">Os Extremos · {currentYear}</p>
                </div>
                <h1 className="text-4xl font-black tracking-tighter text-[#122D34] leading-tight">Do Calhamaço<br/>ao Flash</h1>
              </div>

              <div className="space-y-4 flex-1">
                {stats.topBook && (
                  <div className="rounded-3xl p-5 bg-white/92 border border-white shadow-[0_12px_28px_rgba(46,111,115,0.12)]">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#2E6F73]">🌊 Maior Maré (Calhamaço)</p>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#D5EFED] text-[10px] font-extrabold text-[#2E6F73]">{Number(stats.topBook.total_pages).toLocaleString()} pág.</span>
                    </div>
                    <p className="text-lg font-extrabold text-[#122D34] line-clamp-2">{stats.topBook.book_name}</p>
                  </div>
                )}

                {stats.shortestBook && (
                  <div className="rounded-3xl p-5 bg-[#FFF9F4]/95 border border-[#C88196]/25 shadow-sm">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#9B536A]">🐚 Pequena Concha</p>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8DCE6] text-[10px] font-extrabold text-[#9B536A]">{Number(stats.shortestBook.total_pages).toLocaleString()} pág.</span>
                    </div>
                    <p className="text-lg font-extrabold text-[#122D34] line-clamp-2">{stats.shortestBook.book_name}</p>
                  </div>
                )}

                {stats.fastestBook && (
                  <div className="rounded-3xl p-5 bg-white/92 border border-white shadow-sm">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#2E6F73]">⚡ Brisa Rápida</p>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E6F4EC] text-[10px] font-extrabold text-[#2E6F56]">{stats.fastestBook.readingDays} {stats.fastestBook.readingDays === 1 ? 'dia' : 'dias'}</span>
                    </div>
                    <p className="text-lg font-extrabold text-[#122D34] line-clamp-2">{stats.fastestBook.book_name}</p>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-3 flex items-center justify-center gap-2.5 text-white">
                <img src="/logo-clube-leitoras.png" alt="Logo Clube das Leitoras" className="h-7 w-7 rounded-full object-contain bg-white/95 p-0.5 shadow-sm" />
                <div className="text-left leading-tight">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]">Clube das Leitoras</p>
                  <p className="text-[9px] text-white/80 font-serif italic">Caderno de Leituras</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Card C — Verdades Literárias (Mar) */}
        {stats && selectedCardOption === 'c' && (
          <div 
            ref={cardOptionCRef}
            style={{
              width: '400px',
              minHeight: '710px',
              background: 'linear-gradient(175deg, #F6FCFB 0%, #D9F1F0 44%, #86C7C6 80%, #245B60 100%)',
              margin: '0 auto',
            }}
            className="px-7 pt-7 pb-6 flex flex-col rounded-[2.5rem] shadow-[0_24px_55px_rgba(18,45,52,0.18)] relative border border-white/80 shrink-0 overflow-hidden"
          >
            <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute top-0 left-0 w-full h-24 opacity-60" aria-hidden="true">
              <path d="M0,48 C100,90 220,12 400,52 L400,0 L0,0 Z" fill="#FFFFFF" />
            </svg>
            <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 w-full h-28" aria-hidden="true">
              <path d="M0,66 C95,24 205,106 400,56 L400,140 L0,140 Z" fill="#18494D" fillOpacity="0.48" />
              <path d="M0,96 C120,60 250,126 400,82 L400,140 L0,140 Z" fill="#0F3539" fillOpacity="0.58" />
            </svg>

            <div className="flex flex-col flex-1 relative z-10">
              <div className="text-center mb-6 pt-2">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-[#C88196]/30 shadow-xs mb-3">
                  <Crown size={12} className="text-[#C88196]" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#9B536A]">Verdades Literárias</p>
                </div>
                <h1 className="text-5xl font-black tracking-tighter text-[#122D34]">{currentYear}</h1>
              </div>

              <div className="space-y-4 flex-1">
                {stats.bestRated && (
                  <div className="rounded-3xl p-5 bg-[#2E6F73] text-white shadow-[0_14px_30px_rgba(18,45,52,0.22)]">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Crown size={16} className="text-[#FDE68A]" />
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#D5EFED]">Favorito do Ano</p>
                    </div>
                    <p className="text-xl font-extrabold leading-snug line-clamp-2">{stats.bestRated.book_name}</p>
                  </div>
                )}

                {stats.slowestBook && (
                  <div className="rounded-3xl p-5 bg-white/92 border border-white shadow-sm">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#2E6F73] mb-1">A Longa Travessia</p>
                    <p className="text-lg font-extrabold text-[#122D34] line-clamp-2">{stats.slowestBook.book_name}</p>
                    <p className="text-xs font-serif italic text-[#122D34]/65 mt-0.5">{stats.slowestBook.readingDays} {stats.slowestBook.readingDays === 1 ? 'dia' : 'dias'} de leitura</p>
                  </div>
                )}

                <div className="rounded-3xl p-5 bg-[#FFF9F4]/95 border border-[#C88196]/25 shadow-sm">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#9B536A] mb-1">Maré Alta de Leitura</p>
                  <p className="text-2xl font-black text-[#122D34]">{stats.productiveMonthName}</p>
                  <p className="text-xs text-[#122D34]/70 mt-1">
                    <strong>{stats.productiveMonthCount}</strong> {stats.productiveMonthCount === 1 ? 'livro' : 'livros'} · <strong>{stats.productiveMonthPages.toLocaleString()}</strong> páginas no mês
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-3 flex items-center justify-center gap-2.5 text-white">
                <img src="/logo-clube-leitoras.png" alt="Logo Clube das Leitoras" className="h-7 w-7 rounded-full object-contain bg-white/95 p-0.5 shadow-sm" />
                <div className="text-left leading-tight">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]">Clube das Leitoras</p>
                  <p className="text-[9px] text-white/80 font-serif italic">Caderno de Leituras</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Stories - Retrospectiva (apenas resumo) — Tema Mar Clube das Leitoras */}
          {allBooks.length > 0 && selectedCardOption === 'retrospectiva' && (
            <div className="flex flex-wrap gap-12 justify-center">
              <div
                ref={storyResumoRef}
                style={{
                  width: '400px',
                  minHeight: '820px',
                  background: 'linear-gradient(175deg, #F6FCFB 0%, #D9F1F0 36%, #86C7C6 76%, #21575C 100%)',
                }}
                className="px-7 pt-7 pb-6 flex flex-col rounded-[2.75rem] shadow-[0_26px_60px_rgba(18,45,52,0.22)] relative border border-white/80 shrink-0 overflow-hidden"
              >
                <svg viewBox="0 0 400 110" preserveAspectRatio="none" className="pointer-events-none absolute top-0 left-0 w-full h-24 opacity-70" aria-hidden="true">
                  <path d="M0,44 C95,88 210,8 315,54 C355,72 380,60 400,48 L400,0 L0,0 Z" fill="#FFFFFF" />
                </svg>
                <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 w-full h-28" aria-hidden="true">
                  <path d="M0,64 C85,22 190,108 300,54 C345,32 375,44 400,58 L400,140 L0,140 Z" fill="#18494D" fillOpacity="0.45" />
                  <path d="M0,92 C115,56 240,122 400,76 L400,140 L0,140 Z" fill="#0F3539" fillOpacity="0.6" />
                </svg>
                <div className="pointer-events-none absolute top-20 right-5 h-10 w-10 rounded-full border border-white/60 bg-white/30" />
                <div className="pointer-events-none absolute top-32 left-4 h-4 w-4 rounded-full border border-white/70 bg-white/35" />

                <div className="relative z-10 flex flex-col flex-1">
                  {/* Header */}
                  <div className="text-center mb-5 pt-1">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border border-[#2E6F73]/20 shadow-xs mb-2.5">
                      <span className="h-2 w-2 rounded-full bg-[#C88196]" />
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#2E6F73]">Retrospectiva do Ano</p>
                    </div>
                    <h1 className="text-5xl font-black tracking-tighter text-[#122D34] leading-none">{currentYear}</h1>
                    <p className="mt-1 text-xs font-serif italic text-[#2E6F73]">Minha maré de leituras</p>
                  </div>

                  {/* Livro Destaque */}
                  <div className="mb-4 relative">
                    <div className="absolute -top-2.5 -right-1 bg-[#C88196] text-white text-[10px] font-extrabold px-3 py-1 rounded-full shadow-md flex items-center gap-1 z-20">
                      <Crown size={11} className="fill-white" />
                      TOP 1
                    </div>
                    <div className="rounded-3xl p-4 bg-white/92 border border-white shadow-[0_14px_30px_rgba(18,45,52,0.12)]">
                      <div className="flex items-center gap-3.5">
                        <div className="w-20 h-28 bg-[#E5F4F3] rounded-xl overflow-hidden shadow-lg -rotate-2 border-2 border-white shrink-0 relative">
                          <OptimizedBookCover
                            src={getProxyUrl(stats?.highlightBook?.cover_url)}
                            alt={stats?.highlightBook?.book_name || ""}
                            fill
                            className=""
                            priority
                          />
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <Star size={12} className="fill-[#C88196] text-[#C88196]" />
                            <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#9B536A]">Pérola do Ano</span>
                          </div>
                          <p className="text-sm font-extrabold leading-tight line-clamp-2 text-[#122D34] mb-2">{stats?.highlightBook?.book_name}</p>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D5EFED] text-[#2E6F73]">
                            <BookOpen size={10} />
                            <p className="text-[10px] font-extrabold">
                              {Number(stats?.highlightBook?.total_pages || 0).toLocaleString()} pág.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Stats em Cards */}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="p-3 text-center rounded-2xl bg-white/92 border border-white shadow-sm">
                      <p className="text-2xl font-black text-[#2E6F73]">{stats?.totalBooks}</p>
                      <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#122D34]/60 mt-0.5">Livros</p>
                    </div>
                    <div className="p-3 text-center rounded-2xl bg-white/92 border border-white shadow-sm">
                      <p className="text-xl font-black text-[#122D34] leading-8">{stats?.totalPagesYear.toLocaleString()}</p>
                      <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#122D34]/60 mt-0.5">Páginas</p>
                    </div>
                    <div className="p-3 text-center rounded-2xl bg-[#2E6F73] text-white shadow-sm flex flex-col justify-center">
                      <p className="text-xs font-extrabold line-clamp-1">{stats?.topGenre}</p>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#D5EFED] mt-1">Gênero</p>
                    </div>
                  </div>

                  {/* Gráfico de Gêneros */}
                  <div className="flex-1 flex flex-col items-center justify-center rounded-3xl bg-white/88 border border-white p-3 shadow-sm">
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73] mb-1">Mapa dos meus gêneros</p>
                    <div className="h-44 w-full relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={genreData}
                            innerRadius={34}
                            outerRadius={58}
                            paddingAngle={4}
                            dataKey="value"
                            isAnimationActive={false}
                            label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                            labelLine={{ stroke: '#122D34', strokeWidth: 1, opacity: 0.35 }}
                          >
                            {genreData.map((_, index) => (
                              <Cell key={index} fill={GENRE_COLORS[index % GENRE_COLORS.length]} stroke="#FFFFFF" strokeWidth={2.5} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 w-full mt-1">
                      {genreData.slice(0, 6).map((item, index) => (
                        <div key={index} className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#F2FAF9] border border-[#2E6F73]/10">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: GENRE_COLORS[index % GENRE_COLORS.length] }} />
                          <span className="text-[8px] font-bold text-[#122D34] truncate">{item.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="mt-5 pt-2 flex items-center justify-center gap-2.5 text-white">
                    <img src="/logo-clube-leitoras.png" alt="Logo Clube das Leitoras" className="h-7 w-7 rounded-full object-contain bg-white/95 p-0.5 shadow-sm" />
                    <div className="text-left leading-tight">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]">Clube das Leitoras</p>
                      <p className="text-[9px] text-white/85 font-serif italic">Caderno de leituras</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Biblioteca - Arte Editorial Ex-Libris / Estante Literária */}
          {allBooks.length > 0 && selectedCardOption === 'biblioteca' && (
            <div className="flex flex-wrap gap-12 justify-center">
              {bookChunks.map((chunk, index) => (
                <div
                  key={index}
                  ref={el => { paginasLivrosRef.current[index] = el }}
                  style={{
                    width: '400px',
                    minHeight: '820px',
                    background: 'linear-gradient(168deg, #FCF9F4 0%, #F5EDE2 52%, #ECE0D0 100%)',
                  }}
                  className="p-4 flex flex-col rounded-[2.25rem] shadow-[0_26px_60px_rgba(34,26,20,0.22)] relative border border-[#D7C7B2] overflow-hidden shrink-0"
                >
                  {/* Moldura editorial interna */}
                  <div className="flex-1 flex flex-col rounded-[1.65rem] border border-[#C9B398]/70 bg-[#FFFDF9]/75 px-5 pt-6 pb-5 relative overflow-hidden">
                    {/* Detalhes sutis de canto Ex-Libris */}
                    <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-[#C88196]/12 blur-xl" />
                    <div className="pointer-events-none absolute -bottom-14 -left-14 h-40 w-40 rounded-full bg-[#2E6F73]/12 blur-xl" />

                    {/* Cabeçalho Editorial */}
                    <div className="text-center mb-4 relative z-10">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#122D34] text-[#FBF8F3] shadow-xs mb-2.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C88196]" />
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.26em]">Ex-Libris · Minha Biblioteca</p>
                      </div>

                      <div className="flex items-center justify-center gap-3">
                        <span className="h-px w-8 bg-[#C9B398]" />
                        <h1 className="font-serif text-4xl font-black tracking-tight text-[#122D34]">{currentYear}</h1>
                        <span className="h-px w-8 bg-[#C9B398]" />
                      </div>

                      <div className="mt-1 flex items-center justify-center gap-2">
                        <p className="text-xs font-serif italic text-[#7A5C43]">Estante de histórias que mergulhei</p>
                        {bookChunks.length > 1 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EADFD0] text-[10px] font-extrabold text-[#5E4632]">
                            {index + 1}/{bookChunks.length}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Ficha de métricas - apenas na primeira página */}
                    {index === 0 && (
                      <div className="grid grid-cols-2 gap-2.5 mb-4 relative z-10">
                        <div className="rounded-2xl px-3 py-2.5 text-center bg-white border border-[#DFD1BE] shadow-xs">
                          <p className="text-2xl font-black text-[#2E6F73] leading-none">{finishedBooksData.length || allBooks.length}</p>
                          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#7A5C43]">Livros lidos</p>
                        </div>
                        <div className="rounded-2xl px-3 py-2.5 text-center bg-white border border-[#DFD1BE] shadow-xs">
                          <p className="text-2xl font-black text-[#C88196] leading-none">{(stats?.totalPagesYear || 0).toLocaleString()}</p>
                          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#7A5C43]">Páginas</p>
                        </div>
                      </div>
                    )}

                    {/* Estante de Livros com acabamento de prateleira */}
                    <div
                      className="flex-1 rounded-2xl border border-[#C9B398]/80 p-3.5 shadow-inner relative z-10 flex items-center"
                      style={{
                        background: 'linear-gradient(180deg, #F7EFE4 0%, #EFE4D4 100%)',
                      }}
                    >
                      <div className={`grid ${getGridCols(chunk.length)} w-full content-center items-end`} style={getBookSizeStyles(chunk.length)}>
                        {chunk.map((book, bIdx) => (
                          <Link
                            key={bIdx}
                            href={`/calendario/diario/${encodeURIComponent(book.book_name)}?year=${currentYear}`}
                            className="aspect-3/4.5 w-full rounded-md overflow-hidden bg-white border border-[#D7C7B2] shadow-[0_6px_12px_rgba(34,26,20,0.18)] relative transform transition-all duration-300 group hover:-translate-y-1 hover:shadow-xl"
                          >
                            <OptimizedBookCover
                              src={getProxyUrl(book.cover_url)}
                              alt={book.book_name}
                              fill
                              className="group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/20 to-transparent" />
                          </Link>
                        ))}
                      </div>
                    </div>

                    {/* Rodapé Editorial */}
                    <div className="mt-4 pt-3 border-t border-[#C9B398]/50 flex items-center justify-between text-[#122D34] relative z-10">
                      <div className="flex items-center gap-2">
                        <img src="/logo-clube-leitoras.png" alt="Logo Clube das Leitoras" className="h-7 w-7 rounded-full object-contain bg-white p-0.5 border border-[#DFD1BE] shadow-xs" />
                        <div className="text-left leading-tight">
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#122D34]">Clube das Leitoras</p>
                          <p className="text-[9px] text-[#7A5C43] font-serif italic">Acervo literário · {currentYear}</p>
                        </div>
                      </div>
                      <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                        Edição {currentYear}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* Biblioteca - Sempre visível quando há livros */}
        {allBooks.length > 0 && (
          <div className="space-y-8 pt-12 px-3 max-w-6xl mx-auto">
            {/* Header da biblioteca */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 backdrop-blur-md p-6 border border-dashed rounded-[2.5rem] relative overflow-hidden transition-all" style={vintageCardStyle}>
                <div className="absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl opacity-10" style={{ backgroundColor: editorialPalette.accent }}></div>
                <div className="space-y-2 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 rounded-xl shadow-sm border border-dashed" style={{ backgroundColor: 'rgba(140, 123, 110, 0.12)', borderColor: editorialPalette.border }}>
                      <BookOpen size={18} style={{ color: editorialPalette.accent, opacity: 0.4 }} strokeWidth={1.8} />
                    </div>
                    <h2 className="text-[10px] font-serif font-bold tracking-widest italic uppercase" style={{ color: editorialPalette.accent }}>
                      Minha biblioteca {currentYear}
                    </h2>
                  </div>
                  <p className="text-3xl font-black italic tracking-tighter" style={{ color: editorialPalette.text }}>Estante de leitura</p>
                  <p className="text-xs font-serif italic" style={{ color: editorialPalette.muted }}>Veja livros desejados, em andamento e já lidos</p>
                </div>
                <div className="relative z-10">
                  <div className="px-6 py-3 rounded-[2rem] shadow-sm border border-dashed font-serif italic text-sm flex flex-wrap items-center gap-2" style={{ backgroundColor: editorialPalette.card, color: editorialPalette.text, borderColor: editorialPalette.border }}>
                    <BookOpen size={16} strokeWidth={1.8} style={{ color: editorialPalette.accent, opacity: 0.4 }} />
                    {filteredFinishedBooks.length} {filteredFinishedBooks.length === 1 ? 'Livro concluído' : 'Livros concluídos'}
                    {filteredReadingBooks.length > 0 && (
                      <span className="text-xs opacity-70 ml-2">+ {filteredReadingBooks.length} em leitura</span>
                    )}
                    {filteredPlannedBooks.length > 0 && (
                      <span className="text-xs opacity-70 ml-2">+ {filteredPlannedBooks.length} Desejados</span>
                    )}
                    {allBooks.length !== filteredFinishedBooks.length && (
                      <span className="text-xs opacity-70">({allBooks.length} no total)</span>
                    )}
                  </div>
                </div>
              </div>



              {filteredReadingBooks.length > 0 && (
                <Card className="papel-amassado-card p-5 rounded-3xl">
                  <h3 className="text-sm font-extrabold text-[#C88196] mb-3">Livros em andamento ({filteredReadingBooks.length})</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredReadingBooks.map((book) => {
                      const start = book.start_date ? new Date(book.start_date) : null
                      const days = start ? Math.max(1, Math.ceil((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24))) : '-'
                      return (
                        <Link
                          key={book.id || book.book_name}
                          href={`/calendario/diario/${encodeURIComponent(book.book_name)}?year=${currentYear}`}
                          className="block rounded-2xl border border-[#2E6F73]/15 bg-white p-3.5 transition hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <p className="text-sm font-extrabold text-[#122D34]">{book.book_name}</p>
                          <p className="text-[11px] font-medium text-[#122D34]/60 truncate">{book.author_name || 'Autor não informado'}</p>
                          <p className="text-[11px] font-bold text-[#2E6F73] mt-1.5">{book.start_date ? `Iniciado há ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Início pendente'}</p>
                        </Link>
                      )
                    })}
                  </div>
                </Card>
              )}


              {filteredFinishedBooks.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-serif italic font-black tracking-tighter" style={{ color: editorialPalette.text }}>Livros lidos</h3>
                      <p className="text-xs" style={{ color: editorialPalette.muted }}>Estante com os livros que você já concluiu.</p>
                    </div>
                    <span className="text-sm font-serif font-bold italic" style={{ color: editorialPalette.text }}>{filteredFinishedBooks.length} {filteredFinishedBooks.length === 1 ? 'livro' : 'livros'}</span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${filters.search}-${filters.genres.join('-')}-${filters.ratingMin}-${filters.sortBy}`}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-10"
                    >
                      {/* Dividir em "estantes" de 6 livros cada */}
                      {Array.from({ length: Math.ceil(filteredFinishedBooks.length / 6) }).map((_, shelfIndex) => {
                        const shelfBooks = filteredFinishedBooks.slice(shelfIndex * 6, (shelfIndex + 1) * 6)
                        return (
                          <motion.div
                            key={shelfIndex}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.3, delay: shelfIndex * 0.08 }}
                            className="papel-amassado-card rounded-3xl p-5 sm:p-6 relative overflow-hidden transition-all"
                          >
                            {/* Friso sutil da prateleira */}
                            <div className="absolute bottom-0 left-0 right-0 h-2 bg-[#86C7C6]/35"></div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-5">
                              {shelfBooks.map((book, i) => (
                                <motion.div
                                  key={book.id || book.book_id || i}
                                  initial={{ opacity: 0, y: 20 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.2, delay: i * 0.05 }}
                                  className="group"
                                >
                                      <Link
                                    href={`/calendario/diario/${encodeURIComponent(book.book_name)}?year=${currentYear}`}
                                    className="group block"
                                  >
                                    <div className="relative">
                                      {/* Livro */}
                                      <div className="aspect-2/3 rounded-xl overflow-hidden shadow-md border border-dashed transition-all duration-300 group-hover:shadow-xl group-hover:-translate-y-1 relative" style={{ borderColor: editorialPalette.border, backgroundColor: editorialPalette.card }}>
                                        <OptimizedBookCover
                                          src={getProxyUrl(book.cover_url)}
                                          alt={book.book_name}
                                          fill
                                          className=""
                                        />
                                      </div>

                                      {/* Info do livro */}
                                      <div className="mt-3 px-1 space-y-1.5">
                                        <p className="text-xs font-serif italic font-black tracking-tight line-clamp-2 leading-tight" style={{ color: editorialPalette.text }}>
                                          {book.book_name}
                                        </p>
                                        <p className="text-[10px] font-semibold tracking-widest uppercase line-clamp-1" style={{ color: editorialPalette.subtle }}>
                                          {book.author_name || book.author || 'Autor não informado'}
                                        </p>

                                        {book.rating && (
                                          <div className="flex items-center gap-0.5">
                                            {[...Array(5)].map((_, i) => (
                                              <Star
                                                key={i}
                                                size={11}
                                                className={i < book.rating ? 'text-amber-400' : 'text-slate-300'}
                                                fill={i < book.rating ? 'currentColor' : 'none'}
                                                strokeWidth={1.5}
                                              />
                                            ))}
                                          </div>
                                        )}

                                        <div className="flex items-center justify-between">
                                          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: editorialPalette.subtle }}>
                                            {book.genre || 'Sem gênero'}
                                          </p>
                                          {book.total_pages && (
                                            <p className="text-[9px] font-semibold" style={{ color: editorialPalette.accent }}>
                                              {book.total_pages}p
                                            </p>
                                          )}
                                        </div>

                                        {book.start_date && book.end_date && (
                                          <div className="flex items-center gap-1 pt-0.5">
                                            <Calendar size={9} strokeWidth={1.8} style={{ color: editorialPalette.subtle, opacity: 0.4 }} />
                                            <span className="text-[9px] font-semibold" style={{ color: editorialPalette.subtle }}>
                                              {(() => {
                                                const start = new Date(book.start_date)
                                                const end = new Date(book.end_date)
                                                const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
                                                return `${days} ${days === 1 ? 'dia' : 'dias'}`
                                              })()}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </Link>
                                </motion.div>
                              ))}
                            </div>
                          </motion.div>
                        )
                      })}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              {filteredPlannedBooks.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-serif italic font-black tracking-tighter" style={{ color: editorialPalette.text }}>Lista de desejos</h3>
                      <p className="text-xs" style={{ color: editorialPalette.muted }}>Estante com os livros que você pretende ler.</p>
                    </div>
                    <span className="text-sm font-serif font-bold italic" style={{ color: editorialPalette.text }}>{filteredPlannedBooks.length} {filteredPlannedBooks.length === 1 ? 'livro' : 'livros'}</span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`planned-${filters.search}-${filters.genres.join('-')}-${filters.ratingMin}-${filters.sortBy}`}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-10"
                    >
                      {Array.from({ length: Math.ceil(filteredPlannedBooks.length / 6) }).map((_, shelfIndex) => {
                        const shelfBooks = filteredPlannedBooks.slice(shelfIndex * 6, (shelfIndex + 1) * 6)
                        return (
                          <motion.div
                            key={shelfIndex}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.3, delay: shelfIndex * 0.08 }}
                            className="papel-amassado-card rounded-3xl p-5 sm:p-6 relative overflow-hidden transition-all"
                          >
                            <div className="absolute bottom-0 left-0 right-0 h-2 bg-[#C88196]/25"></div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-5">
                              {shelfBooks.map((book, i) => (
                                <motion.div
                                  key={book.id || book.book_id || i}
                                  initial={{ opacity: 0, y: 20 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.2, delay: i * 0.05 }}
                                  className="group"
                                >
                                  <div className="relative">
                                    <div className="absolute top-2 right-2 z-10">
                                      <Button size="icon" variant="outline" className="h-8 w-8 p-0 border-dashed" style={{ borderColor: editorialPalette.border, backgroundColor: `${editorialPalette.card}F2` }} onClick={(e) => { e.stopPropagation(); setBookToEdit(book); setEditDialogOpen(true) }}>
                                        <Edit2 size={14} />
                                      </Button>
                                    </div>
                                    <Link
                                      href={`/calendario/diario/${encodeURIComponent(book.book_name)}?year=${currentYear}`}
                                      className="group block"
                                      title={`Abrir diário de ${book.book_name}`}
                                    >
                                      <div className="aspect-2/3 rounded-xl overflow-hidden shadow-md border border-dashed transition-all duration-300 group-hover:shadow-xl group-hover:-translate-y-1 relative" style={{ borderColor: editorialPalette.border, backgroundColor: editorialPalette.card }}>
                                        <OptimizedBookCover
                                          src={getProxyUrl(book.cover_url)}
                                          alt={book.book_name}
                                          fill
                                          className=""
                                        />
                                      </div>

                                      <div className="mt-3 px-1 space-y-1.5">
                                        <p className="text-xs font-serif italic font-black tracking-tight line-clamp-2 leading-tight" style={{ color: editorialPalette.text }}>
                                          {book.book_name}
                                        </p>
                                        <p className="text-[10px] font-semibold tracking-widest uppercase" style={{ color: editorialPalette.subtle }}>
                                          {book.author_name || 'Autor não informado'}
                                        </p>
                                        <div className="flex items-center justify-between">
                                          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: editorialPalette.subtle }}>
                                            {book.genre || 'Sem gênero'}
                                          </p>
                                          <span className="text-[10px] font-bold tracking-widest uppercase" style={{ color: editorialPalette.accent }}>
                                            Desejado
                                          </span>
                                        </div>
                                      </div>
                                    </Link>
                                  </div>
                                </motion.div>
                              ))}
                            </div>
                          </motion.div>
                        )
                      })}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

        {/* Mensagem quando não há livros */}
        {allBooks.length === 0 && (
           <div className="flex flex-col items-center justify-center py-32 border border-dashed rounded-[2.5rem] text-center space-y-4" style={{ borderColor: editorialPalette.border, color: editorialPalette.text, opacity: 0.5, backgroundColor: editorialPalette.card }}>
             <BookOpen size={40} strokeWidth={1.5} />
             <p className="font-serif italic text-sm">Nenhum livro lido em {currentYear}</p>
          </div>
        )}

        <EditBookDialog
          open={editDialogOpen}
          onClose={() => { setEditDialogOpen(false); setBookToEdit(null)}}
          bookName={bookToEdit?.book_name || ''}
          bookData={{
            author: bookToEdit?.author_name || bookToEdit?.author || '',
            pages: Number(bookToEdit?.total_pages || 0),
            rating: Number(bookToEdit?.rating || 0),
            notes: bookToEdit?.review || '',
            genre: bookToEdit?.genre || '',
            categories: bookToEdit?.categories,
            cover_url: bookToEdit?.cover_url || ''
          }}
          onSave={handleSaveBook}
        />

      </div>
    </div>
  )
}