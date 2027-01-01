"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, Trash2, Edit2, BookMarked, Calendar, CheckCircle2, XCircle, Star, Plus, Info } from "lucide-react"
import { getReadingData, saveReadingDay, invalidateReadingDataCache } from "@/lib/calendario-api-client"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { BookSearchDialog } from "@/components/calendario/book-search-dialog"
import { EditBookDialog } from "@/components/calendario/edit-book-dialog"
import { DeleteConfirmDialog } from "@/components/calendario/delete-confirm-dialog"
import { ProgressModal } from "@/components/calendario/ProgressModal"
import { OptimizedBookCover } from "@/components/calendario/optimized-book-cover"
import type { BookSearchResult } from "@/lib/calendario-google-books"

const yearlyReadingsCache = new Map<string, any[]>()

function getYearlyCacheKey(email: string, year: number) {
  return `${email.toLowerCase()}::${year}`
}

export function MonthCalendar({ month, days, year, userEmail, monthIndex, themePrimary, initialReadings, initialReadingsLoaded }: any) {
  const PLACEHOLDER_IMAGE = "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=300&auto=format&fit=crop"
  const initialYearRef = useRef(year)
  const hasInitialReadings = Array.isArray(initialReadings) && initialReadings.length > 0
  const safeCoverUrl = (url?: string) => {
    if (!url || !url.trim()) return PLACEHOLDER_IMAGE
    const trimmed = url.trim()
    // permite URL padrão de imagem ou data URI para imagens base64
    if (/^data:image\/(?:png|jpe?g|webp|avif|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed
    if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
      // Mantém URL direta (com upgrade para https) para evitar indisponibilidade de proxy.
      return trimmed.replace(/^http:\/\//i, 'https://')
    }
    return PLACEHOLDER_IMAGE
  }

  const [readings, setReadings] = useState<any[]>(initialReadings ?? [])
  const [progressLogs, setProgressLogs] = useState<any[]>([])
  const [isLoadingData, setIsLoadingData] = useState<boolean>(!hasInitialReadings)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [activeSummary, setActiveSummary] = useState<'lendo' | 'lido' | 'planejados' | ''>('')
  const [isPlanning, setIsPlanning] = useState(false)

  useEffect(() => {
    if (!initialReadingsLoaded) return
    const cacheKey = getYearlyCacheKey(userEmail, year)
    const cachedRows = yearlyReadingsCache.get(cacheKey)
    const nextRows = cachedRows ?? (Array.isArray(initialReadings) ? initialReadings : [])
    if (!cachedRows) yearlyReadingsCache.set(cacheKey, nextRows)
    setReadings(nextRows)
    initialYearRef.current = year
  }, [userEmail, initialReadingsLoaded, initialReadings, year])

  const normalizeStatus = (status: string | undefined) => (status || '').toLowerCase().trim()

  const PLANNED_STATUSES = ['planejado', 'planejados', 'planned', 'planning', 'quero-ler', 'quero ler', 'wishlist', 'desejado']
  const READING_STATUSES = ['lendo', 'reading', 'in progress', 'in-progress', 'em andamento', 'andamento', 'currently reading', 'currently-reading']
  const FINISHED_STATUSES = ['lido', 'finished', 'concluido', 'concluído', 'read', 'finalizado']

  const monthStart = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0))
  const monthEnd = new Date(Date.UTC(year, monthIndex, days || 31, 23, 59, 59))

  const bookInMonth = (r: any) => {
    const status = normalizeStatus(r.status)
    const start = r.start_date ? new Date(r.start_date) : null
    const end = r.end_date ? new Date(r.end_date) : null

    const isOngoing = READING_STATUSES.includes(status)
    const isFinished = FINISHED_STATUSES.includes(status)
    const isPlanned = PLANNED_STATUSES.includes(status)

    const intersects = (s: Date | null, e: Date | null) => {
      if (!s && !e) return true
      const sTime = s ? s.getTime() : Number.MIN_SAFE_INTEGER
      const eTime = e ? e.getTime() : Number.MAX_SAFE_INTEGER
      return sTime <= monthEnd.getTime() && eTime >= monthStart.getTime()
    }

    if (isOngoing) {
      return intersects(start, end)
    }

    if (isFinished) {
      if (!end && !start) return false
      const hasEndInMonth = end && end >= monthStart && end <= monthEnd
      const hasStartInMonth = start && start >= monthStart && start <= monthEnd
      return !!hasEndInMonth || !!hasStartInMonth
    }

    if (isPlanned) {
      if (start) return start >= monthStart && start <= monthEnd
      return Number(r.month) === monthIndex + 1 && Number(r.year) === year
    }

    return intersects(start, end)
  }

  const booksThisMonth = readings.filter(bookInMonth)
  const haveReadThisMonth = booksThisMonth.filter(r => FINISHED_STATUSES.includes(normalizeStatus(r.status))).length
  const readingNowThisMonth = booksThisMonth.filter(r => READING_STATUSES.includes(normalizeStatus(r.status))).length
  const havePlannedThisMonth = booksThisMonth.filter(r => PLANNED_STATUSES.includes(normalizeStatus(r.status))).length

  const getBookDay = (book: any) => {
    const status = normalizeStatus(book.status)
    const dateStr = book.end_date || book.start_date || null
    if (dateStr) {
      const date = new Date(dateStr)
      if (!isNaN(date.getTime())) return date.getUTCDate()
    }
    return Number(book.day) || 0
  }

  const todayDay = new Date().getDate()

  const sortedBooksThisMonth = useMemo(() => {
    return [...booksThisMonth].sort((a, b) => {
      const dayA = getBookDay(a)
      const dayB = getBookDay(b)
      const groupA = dayA >= todayDay ? 0 : 1
      const groupB = dayB >= todayDay ? 0 : 1
      if (groupA !== groupB) return groupA - groupB
      return dayB - dayA
    })
  }, [booksThisMonth, todayDay])

  const readingsByDay = useMemo(() => {
    const map: any[][] = Array.from({ length: days || 31 }, () => [])
    const normalizedMonthStart = monthStart.getTime()
    const normalizedMonthEnd = monthEnd.getTime()

    readings.forEach((r) => {
      const status = normalizeStatus(r.status)
      const startStr = r.start_date?.split('T')[0] || null
      const endStr = r.end_date?.split('T')[0] || null
      const readingStatus = READING_STATUSES.includes(status)
      const plannedStatus = PLANNED_STATUSES.includes(status)

      if (!startStr && !endStr) {
        const bookDay = Number(r.day) || 0
        if (bookDay >= 1 && bookDay <= (days || 31)) {
          map[bookDay - 1].push(r)
        } else if (readingStatus) {
          const currentDate = new Date()
          const isCurrentMonth = year === currentDate.getFullYear() && monthIndex === currentDate.getMonth()
          if (isCurrentMonth) {
            const anchorDay = Math.min(Math.max(todayDay, 1), days || 31)
            map[anchorDay - 1].push(r)
          } else if (Number(r.month) === monthIndex + 1 && Number(r.year) === year) {
            map[0].push(r)
          }
        } else if (plannedStatus && Number(r.month) === monthIndex + 1 && Number(r.year) === year) {
          // Planned entries without dates are anchored to day 1 so they stay visible.
          map[0].push(r)
        }
        return
      }

      const startDate = startStr ? new Date(startStr) : null
      const endDate = endStr ? new Date(endStr) : null
      if (readingStatus && !startDate) return

      const effectiveStart = startDate ? new Date(Math.max(startDate.getTime(), normalizedMonthStart)) : new Date(normalizedMonthStart)
      const effectiveEnd = endDate
        ? new Date(Math.min(endDate.getTime(), normalizedMonthEnd))
        : readingStatus
          ? new Date(normalizedMonthEnd)
          : startDate
            ? new Date(Math.min(startDate.getTime(), normalizedMonthEnd))
            : new Date(normalizedMonthEnd)

      if (effectiveStart.getTime() > normalizedMonthEnd || effectiveEnd.getTime() < normalizedMonthStart) return

      const startDay = effectiveStart.getUTCDate()
      const endDay = effectiveEnd.getUTCDate()
      for (let dayIndex = startDay; dayIndex <= endDay; dayIndex += 1) {
        if (dayIndex >= 1 && dayIndex <= (days || 31)) {
          map[dayIndex - 1].push(r)
        }
      }
    })

    return map
  }, [readings, days, monthStart, monthEnd])

  const [searchDialogOpen, setSearchDialogOpen] = useState(false)
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [progressBook, setProgressBook] = useState<any>(null)
  const [bookToEdit, setBookToEdit] = useState<any>(null)
  const [bookToDelete, setBookToDelete] = useState<string>("")
  const selectedDayReadings = selectedDay ? readingsByDay[selectedDay - 1] || [] : []

  const progressLogsByDay = useMemo(() => {
    const map: Record<number, any[]> = {}
    const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`
    progressLogs.forEach((log) => {
      const rawDate = String(log?.created_at || "")
      const datePart = rawDate.slice(0, 10)
      if (!datePart.startsWith(prefix)) return
      const dayNum = Number(datePart.slice(8, 10))
      if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > (days || 31)) return
      if (!map[dayNum]) map[dayNum] = []
      map[dayNum].push(log)
    })
    return map
  }, [progressLogs, year, monthIndex, days])

  const loadProgressLogs = async () => {
    if (!userEmail) return
    try {
      const res = await fetch('/api/calendario/progress', { cache: 'no-store' })
      if (!res.ok) return
      const data = await res.json()
      setProgressLogs(Array.isArray(data?.logs) ? data.logs : [])
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadProgressLogs()
  }, [userEmail])

  const summaryFilter = activeSummary

  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  // Carregar dados
  async function loadData() {
    if (!userEmail) return
    const cacheKey = getYearlyCacheKey(userEmail, year)

    if (yearlyReadingsCache.has(cacheKey)) {
      const cachedRows = yearlyReadingsCache.get(cacheKey) || []
      setReadings(cachedRows)
      setLoadError(null)
      setIsLoadingData(false)
      return
    }

    setIsLoadingData(true)
    setLoadError(null)

    try {
      const response: any = await getReadingData(userEmail, year, false)
      const finalData = response?.data ? response.data : response
      const rows = Array.isArray(finalData) ? finalData : []
      yearlyReadingsCache.set(cacheKey, rows)
      setReadings(rows)
    } catch (err) {
      console.error("Erro ao carregar dados:", err)
      setLoadError("Falha ao carregar livros do calendário")
      setReadings([])
      toast.error("Falha ao carregar livros do calendário")
    } finally {
      setIsLoadingData(false)
    }
  }

  useEffect(() => {
    if (!userEmail) return
    if (hasInitialReadings && year === initialYearRef.current && initialReadingsLoaded) {
      setIsLoadingData(false)
      setLoadError(null)
      return
    }
    loadData()
  }, [userEmail, year, hasInitialReadings, initialReadingsLoaded])

  // Função para calcular dias (sua função de negócio)
  const calculateDays = (start: string, end: string) => {
    if (!start || !end) return null
    const s = new Date(start); const e = new Date(end)
    s.setHours(0,0,0,0); e.setHours(0,0,0,0)
    const diff = Math.abs(e.getTime() - s.getTime())
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1
  }

  // Handlers
  async function handlePlanBook(book: BookSearchResult) {
    if (!userEmail) return
    setIsUpdating(true)

    let startDateValue = null
    if (selectedDay !== null) {
      startDateValue = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}T12:00:00Z`
    }

    const genre = Array.isArray(book.categories)
      ? book.categories.join(', ')
      : book.categories || ''

    try {
      const response = await fetch('/api/calendario/reading-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PLAN_READING',
          email: userEmail,
          bookName: book.title,
          author: book.authors || '',
          genre,
          coverUrl: book.cover || '',
          startDate: startDateValue,
          day: selectedDay ?? null,
          year,
          month: monthIndex + 1,
          totalPages: book.pages || 0
        })
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || 'Erro ao adicionar planejado')
      }

      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
      await loadData()
      setSearchDialogOpen(false)
      setIsPlanning(false)
      toast.success('Livro adicionado como planejado!')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível adicionar planejado'
      toast.error(message)
      console.error(err)
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleSelectBook(book: BookSearchResult) {
    if (!userEmail) return
    setIsUpdating(true)

    if (isPlanning) {
      await handlePlanBook(book)
      return
    }

    if (selectedDay === null) {
      toast.error('Selecione um dia para começar a leitura')
      setIsUpdating(false)
      return
    }

    const genre = Array.isArray(book.categories)
      ? book.categories.join(', ')
      : book.categories || ''
    const dateFormatted = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}T12:00:00Z`

    try {
      await saveReadingDay(
        userEmail,
        year,
        monthIndex + 1,
        selectedDay,
        dateFormatted,
        dateFormatted,
        book.title,
        'START_READING',
        book.cover,
        book.authors,
        genre,
        book.pages
      )
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
      await loadData()
      setSearchDialogOpen(false)
      setIsPlanning(false)
      toast.success('Leitura iniciada! Conclua quando terminar de ler.')
      setActiveSummary('lendo')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar'
      toast.error(message)
      console.error(err)
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleFinishReading(day: number, book: any, e: React.MouseEvent) {
    e.stopPropagation()
    setIsUpdating(true)
    const dateFormatted = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}T12:00:00Z`
    try {
      await saveReadingDay(
        userEmail,
        year,
        monthIndex + 1,
        day,
        dateFormatted,
        dateFormatted,
        book.book_name || book.bookName || "",
        "FINISH_READING",
        book.cover_url || book.cover || "",
        book.author_name || book.author || "",
        book.genre || book.genres || "",
        book.total_pages || book.pages || 0
      )
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
      await loadData()
      toast.success("Parabéns pela conclusão! 🎉")
    } catch (err) {
      toast.error("Erro ao finalizar")
      console.error(err)
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleStartPlanned(book: any) {
    if (!userEmail || !book?.book_name) return
    setIsUpdating(true)

    const now = new Date()
    const startDateObject = book.start_date ? new Date(book.start_date) : now
    const finalDateObj = new Date(startDateObject)
    finalDateObj.setUTCHours(12,0,0,0)

    const dateFormatted = finalDateObj.toISOString()
    const yearValue = finalDateObj.getUTCFullYear()
    const monthValue = finalDateObj.getUTCMonth() + 1
    const dayValue = finalDateObj.getUTCDate()

    const genre = Array.isArray(book.categories)
      ? book.categories.join(', ')
      : book.genre || book.categories || ''

    try {
      await saveReadingDay(
        userEmail,
        yearValue,
        monthValue,
        dayValue,
        dateFormatted,
        dateFormatted,
        book.book_name,
        "START_READING",
        book.cover_url || book.cover || "",
        book.author_name || book.author || "",
        genre,
        book.total_pages || 0
      )
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, yearValue))
      await loadData()
      toast.success("Plano iniciado! Agora está em leitura.")
      setActiveSummary('lendo')
    } catch (err) {
      toast.error("Erro ao mover para lendo")
    } finally {
      setIsUpdating(false)
    }
  }

  function handleEdit(book: any) {
    setBookToEdit(book)
    setEditDialogOpen(true)
  }

  async function handleConcludePlanned(book: any) {
    if (!userEmail || !book?.book_name) return
    setIsUpdating(true)
    try {
      const now = new Date()
      const dateFormatted = now.toISOString()
      await saveReadingDay(
        userEmail,
        now.getUTCFullYear(),
        now.getUTCMonth() + 1,
        now.getUTCDate(),
        dateFormatted,
        dateFormatted,
        book.book_name,
        "FINISH_READING",
        book.cover_url || book.cover || "",
        book.author_name || book.author || "",
        book.total_pages || book.pages || 0
      )
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, now.getUTCFullYear()))
      await loadData()
      toast.success("Livro marcado como concluído!")
      setActiveSummary('lido')
    } catch (err) {
      toast.error("Erro ao marcar completado")
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleUpdateBook(book: any, data: { newName: string; author: string; pages: number; rating: number; notes: string; cover_url?: string; genre?: string; format?: string; owned?: boolean; status?: string; year?: number; startDate?: string; endDate?: string }) {
    setIsUpdating(true)
    try {
      const nextStatus = data.status ?? book.status
      const resolvedEndDate =
        nextStatus && nextStatus !== "lido"
          ? null
          : data.endDate !== undefined
            ? (data.endDate || null)
            : (book.end_date ?? book.endDate ?? null)
      const resolvedStartDate =
        data.startDate !== undefined
          ? (data.startDate || null)
          : (book.start_date ?? book.startDate ?? null)

      let targetYear = data.year || book.year || year
      let targetMonth = book.month || (monthIndex + 1)
      const dateRef = resolvedEndDate || resolvedStartDate
      if (dateRef) {
        const parsed = new Date(dateRef)
        if (!isNaN(parsed.getTime())) {
          targetYear = parsed.getUTCFullYear()
          targetMonth = parsed.getUTCMonth() + 1
        }
      }

      const response = await fetch("/api/calendario/reading-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPDATE_REVIEW",
          email: userEmail,
          id: book.id,
          oldBookName: book.book_name,
          bookName: data.newName,
          author: data.author || book.author_name || book.author || null,
          rating: data.rating,
          coverUrl: data.cover_url || book.cover_url || "",
          totalPages: data.pages || book.total_pages || 0,
          review: data.notes || "",
          genre: data.genre || book.genre || "",
          format: data.format || book.format || null,
          owned: data.owned !== undefined ? data.owned : book.owned || false,
          status: nextStatus,
          year: targetYear,
          month: targetMonth,
          startDate: resolvedStartDate,
          endDate: resolvedEndDate,
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error || "Falha ao salvar edição")
      }
      invalidateReadingDataCache(userEmail)
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, targetYear))
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
      await loadData()
      toast.success("Informações salvas com sucesso!")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao salvar edição"
      toast.error(message)
    } finally {
      setIsUpdating(false)
    }
  }

  async function handleConfirmDelete() {
    if (!bookToDelete || !userEmail) return
    setIsUpdating(true)
    try {
      await fetch("/api/calendario/reading-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE_READING", email: userEmail, bookName: bookToDelete })
      })
      yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
      await loadData()
      setDeleteDialogOpen(false)
      toast.success("Livro removido")
    } catch (err) {
      toast.error("Erro ao excluir")
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <button
            onClick={() => setActiveSummary(activeSummary === 'lendo' ? '' : 'lendo')}
            className={`rounded-full border px-4 py-1.5 transition-all ${activeSummary === 'lendo' ? 'border-[#2E6F73] bg-[#D5EFED] text-[#122D34] shadow-xs' : 'border-[#2E6F73]/20 bg-white/80 text-[#2E6F73] hover:bg-[#D5EFED]/50'}`}>
            Lendo ({readingNowThisMonth})
          </button>
          <button
            onClick={() => setActiveSummary(activeSummary === 'lido' ? '' : 'lido')}
            className={`rounded-full border px-4 py-1.5 transition-all ${activeSummary === 'lido' ? 'border-[#C88196] bg-[#C88196]/15 text-[#9B536A] shadow-xs' : 'border-[#C88196]/30 bg-white/80 text-[#9B536A] hover:bg-[#C88196]/10'}`}>
            Concluídos ({haveReadThisMonth})
          </button>
          <button
            onClick={() => setActiveSummary(activeSummary === 'planejados' ? '' : 'planejados')}
            className={`rounded-full border px-4 py-1.5 transition-all ${activeSummary === 'planejados' ? 'border-[#2E6F73] bg-[#E5F4F3] text-[#122D34] shadow-xs' : 'border-[#2E6F73]/20 bg-white/80 text-[#122D34]/75 hover:bg-[#E5F4F3]'}`}>
            Planejados ({havePlannedThisMonth})
          </button>
        </div>

        <button
          onClick={() => {
            setIsPlanning(true)
            setSelectedDay(null)
            setActiveSummary('planejados')
            setSearchDialogOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6F73] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#23575b] transition"
        >
          <Plus size={14} /> Planejar livro
        </button>
      </div>

      {isLoadingData && (
        <div className="text-center text-xs text-[#2E6F73] font-bold">
          <span className="inline-flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Atualizando dados do mês...
          </span>
        </div>
      )}
      {loadError && <div className="text-center text-xs text-rose-600 font-bold">{loadError}</div>}

      {summaryFilter && (
        <div className="mb-6 p-3 rounded-xl border border-slate-200 bg-white shadow-sm">
            <p className="text-xs font-bold mb-2 uppercase text-slate-500">
              {summaryFilter === 'lendo' && 'Livros em leitura'}
              {summaryFilter === 'lido' && 'Livros concluídos'}
              {summaryFilter === 'planejados' && 'Livros planejados'}
            </p>
            <div className="space-y-2">
              {sortedBooksThisMonth
                .filter((r) => {
                  const status = normalizeStatus(r.status)
                  if (summaryFilter === 'lendo') return READING_STATUSES.includes(status)
                  if (summaryFilter === 'lido') return FINISHED_STATUSES.includes(status)
                  return PLANNED_STATUSES.includes(status)
                })
                .map((r) => (
                  <div key={`${r.book_name}-${r.id || r.start_date || Math.random()}`} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100 bg-slate-50">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{r.book_name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{r.author_name || r.author || 'Autor não informado'}</p>
                    </div>
                    {summaryFilter === 'planejados' && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          onClick={() => handleStartPlanned(r)}
                          disabled={isUpdating}
                          className="text-[10px] font-black uppercase rounded bg-slate-100 text-slate-700 border border-slate-200 px-2 py-1 hover:bg-slate-200 disabled:opacity-50"
                        >
                          Iniciar
                        </button>
                        <button
                          onClick={() => handleConcludePlanned(r)}
                          disabled={isUpdating}
                          className="text-[10px] font-black uppercase rounded border border-emerald-200 bg-emerald-100 text-emerald-800 px-2 py-1 hover:bg-emerald-200 disabled:opacity-50"
                        >
                          Concluir
                        </button>
                        <button
                          onClick={() => handleEdit(r)}
                          className="text-[10px] font-black uppercase rounded border border-slate-300 px-2 py-1 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => { setBookToDelete(r.book_name); setDeleteDialogOpen(true) }}
                          className="text-[10px] font-black uppercase rounded border border-rose-200 text-rose-700 px-2 py-1 hover:bg-rose-50"
                        >
                          Excluir
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
      )}

      {/* Container Principal do Calendário */}
      <div className="relative rounded-2xl border border-[rgba(18,45,52,0.1)] bg-[#F2FAF9]/65 p-3 sm:p-6">
        <div className="grid grid-cols-7 gap-2 mb-4 px-1 sm:px-2">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
            <span key={d} className="text-[9px] sm:text-[10px] font-extrabold uppercase text-[#2E6F73] tracking-[0.22em] text-center bg-white/90 py-1.5 rounded-full border border-[#2E6F73]/10">{d}</span>
          ))}
        </div>

        {/* Grade do Calendário - 7 Colunas em PC e Mobile */}
        <div className="mb-3 flex flex-wrap items-center justify-end gap-4 px-1 text-[11px] font-semibold text-[#122D34]/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-[#2E6F73]/50 bg-[#D5EFED] inline-block" />
            Dia lido
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-[#B7A88E]/60 bg-[#FFFEFA] inline-block" />
            Dia não lido
          </span>
        </div>
        <div className="grid grid-cols-7 gap-2 sm:gap-4">
        {Array.from({ length: monthStart.getUTCDay() }).map((_, i) => (
          <div key={`empty-${i}`} className="pointer-events-none" />
        ))}
        {Array.from({ length: days || 31 }, (_, i) => i + 1).map((day) => {
          const currentDayStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const isFuture = currentDayStr > todayStr
          const isToday = currentDayStr === todayStr
          const isSelected = selectedDay === day
          const dayReadings = readingsByDay[day - 1] || []
          const dayLogs = progressLogsByDay[day] || []
          const hasReadOnDay = dayLogs.length > 0

          return (
            <motion.div 
              key={day}
              layout
              role="button"
              tabIndex={0}
              onClick={() => setSelectedDay(day)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  setSelectedDay(day)
                }
              }}
              aria-label={`${day} de ${month}${isToday ? ', hoje' : ''}${hasReadOnDay ? ', dia lido' : ', dia não lido'}${dayReadings.length ? `, ${dayReadings.length} livros` : ''}`}
              aria-pressed={isSelected}
              className={`relative flex aspect-square h-auto flex-col p-1.5 sm:p-3 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C88196]
                ${isSelected ? 'border-[#C88196] bg-[#FFF9F7] shadow-[0_4px_14px_rgba(200,129,150,0.18)] ring-1 ring-[#C88196]/25' : hasReadOnDay ? 'border-[#2E6F73]/40 bg-[#D5EFED]/70' : isToday ? 'border-[#86C7C6] bg-[#FFFEFA]' : 'border-[#B7A88E]/35 bg-[#FFFEFA]'}
                ${isFuture ? 'opacity-75' : 'hover:-translate-y-0.5 hover:border-[#86C7C6] hover:shadow-sm'}
              `}
            >
              {/* Número do Dia */}
              <div className="absolute inset-0 p-2 sm:p-3 pointer-events-none z-20">
              <div className="flex justify-between items-start gap-1 mb-1 sm:mb-2">
                <span
                    className={`inline-flex h-6 min-w-6 sm:h-7 sm:min-w-7 items-center justify-center text-xs sm:text-sm font-extrabold px-1.5 rounded-full ${hasReadOnDay ? 'bg-[#2E6F73] text-white' : isSelected ? 'bg-[#C88196] text-white' : isToday ? 'border-2 border-[#2E6F73] text-[#2E6F73] bg-white' : 'text-[#122D34]/75'}`}
                >
                  {day}
                </span>
              </div>
            </div>

              {/* Conteúdo do Dia */}
              <div className="flex-1 overflow-y-auto no-scrollbar space-y-1 mt-8 sm:mt-10">
                {dayReadings.length > 0 && (
                  <div className="flex flex-wrap gap-1 sm:gap-1.5">
                    {dayReadings.map((r, i) => (
                      <OptimizedBookCover
                        key={`${r.book_name}-${r.id || i}`}
                        src={safeCoverUrl(r.cover_url || r.cover)}
                        alt={r.book_name || "Capa do livro"}
                        width={24}
                        height={32}
                        className="w-5 h-7 sm:w-6 sm:h-8 rounded-md border border-white object-cover shadow-sm"
                      />
                    ))}
                  </div>
                )}

              </div>
            </motion.div>
          )
        })}
      </div>
      </div>

      {selectedDay !== null && (
        <section className="mt-4 papel-amassado-card rounded-2xl p-4 sm:p-5" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#122D34]/10 pb-3">
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">Página do dia</p>
              <h3 className="mt-0.5 font-alice text-xl font-bold italic text-[#C88196]">{selectedDay} de {month}</h3>
              <p className="text-xs text-[#122D34]/65">
                {selectedDayReadings.length
                  ? `${selectedDayReadings.length} registro(s) neste dia`
                  : "Ainda não há leituras registradas nesta página."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                className="rounded-full bg-[#2E6F73] text-white"
                onClick={() => {
                  const selectedDate = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`
                  setIsPlanning(selectedDate > todayStr)
                  setSearchDialogOpen(true)
                }}
              >
                <Plus size={14} className="mr-1" />
                {`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}` > todayStr
                  ? "Planejar para este dia"
                  : "Adicionar leitura"}
              </Button>
              <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setSelectedDay(null)}>
                Fechar
              </Button>
            </div>
          </div>

          {selectedDayReadings.length > 0 && (
            <div className="mt-3 divide-y divide-[#122D34]/10">
              {selectedDayReadings.map((book: any, index: number) => {
                const status = normalizeStatus(book.status)
                const isReading = READING_STATUSES.includes(status)
                const isPlanned = PLANNED_STATUSES.includes(status)
                const isFinished = FINISHED_STATUSES.includes(status)
                const dayLog = (progressLogsByDay[selectedDay] || []).find(
                  (log: any) => String(log.book_name || "").toLowerCase() === String(book.book_name || "").toLowerCase()
                )
                return (
                  <div key={`${book.id || book.book_name}-${index}`} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <OptimizedBookCover
                      src={safeCoverUrl(book.cover_url || book.cover)}
                      alt={book.book_name || "Capa do livro"}
                      width={40}
                      height={56}
                      className="h-14 w-10 rounded-md border border-white object-cover shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold text-[#122D34]">{book.book_name}</p>
                      <p className="text-[11px] text-[#2E6F73]">
                        {isReading ? "Lendo agora" : isPlanned ? "Quero ler" : isFinished ? "Concluído" : book.status}
                        {book.current_page ? ` · pág. ${book.current_page}` : ""}
                        {dayLog ? ` · ✓ lido neste dia (${dayLog.percent ?? 0}%)` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isPlanned && (
                        <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => handleStartPlanned(book)}>
                          Iniciar
                        </Button>
                      )}
                      {isReading && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="rounded-full border-[#2E6F73]/30 text-[#2E6F73] hover:bg-[#D5EFED]/60"
                            onClick={() => setProgressBook(book)}
                            title="Registrar páginas ou avanço de leitura neste dia sem finalizar o livro"
                          >
                            {`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}` === todayStr ? "Li hoje" : "Li neste dia"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="rounded-full bg-[#2E6F73] text-white"
                            onClick={(event) => handleFinishReading(selectedDay, book, event as any)}
                            title="Encerrar a leitura deste livro na data selecionada"
                          >
                            Finalizar livro
                          </Button>
                        </>
                      )}
                      <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => handleEdit(book)}>
                        Editar
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Dialogs mantidos com todas as suas props */}
      <BookSearchDialog 
        open={searchDialogOpen} 
        onClose={() => { setSearchDialogOpen(false); setIsPlanning(false); }} 
        onSelectBook={handleSelectBook} 
      />
      <EditBookDialog 
        open={editDialogOpen} 
        onClose={() => setEditDialogOpen(false)} 
        onSave={async (data) => {
          if (bookToEdit) {
            await handleUpdateBook(bookToEdit, data)
          }
          setEditDialogOpen(false)
        }} 
        bookName={bookToEdit?.book_name || ""} 
        bookData={bookToEdit} 
      />
      <DeleteConfirmDialog 
        open={deleteDialogOpen} 
        onClose={() => setDeleteDialogOpen(false)} 
        onConfirm={handleConfirmDelete} 
        bookName={bookToDelete} 
        isLoading={isUpdating} 
      />
      <ProgressModal
        open={Boolean(progressBook)}
        onClose={() => setProgressBook(null)}
        book={progressBook}
        date={
          selectedDay !== null
            ? `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`
            : undefined
        }
        dateLabel={selectedDay !== null ? `${selectedDay} de ${month}` : undefined}
        onSaved={async () => {
          if (userEmail) {
            invalidateReadingDataCache(userEmail)
            yearlyReadingsCache.delete(getYearlyCacheKey(userEmail, year))
          }
          await Promise.all([loadData(), loadProgressLogs()])
        }}
      />
    </div>
  )
}