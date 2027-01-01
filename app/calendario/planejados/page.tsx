"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { motion, AnimatePresence } from "framer-motion"
import { BookOpen, Loader2, Edit3, Sun, Moon, Sparkles, Trash2, Check, Book as BookIcon, Play, Search, X, Upload, Heart, FileSpreadsheet } from "lucide-react"
import { getReadingData, saveReadingDay, planReading, editReading, deleteReading, setReadingStatus, invalidateReadingDataCache, getShelfData, updateShelf, type ShelfAction, type ShelfData } from "@/lib/calendario-api-client"
import { getDemoBooks, getDemoShelfData } from "@/lib/calendario-demo-books"
import { searchBooks } from "@/lib/calendario-google-books"
import { toast } from "sonner"
import Link from "next/link"
import { EditBookDialog } from "@/components/calendario/edit-book-dialog"
import { CalendarioAppBar } from "@/components/calendario/CalendarioAppBar"
import { CadernoPageHeader } from "@/components/calendario/CadernoPageHeader"
import { getShelfStatus, type ShelfStatus } from "@/lib/calendario-reading-status"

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

export default function PlanejadosPage() {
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
  const [books, setBooks] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTheme, setActiveTheme] = useState<ThemeKey>('light')
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear())
  const [shelfStatus, setShelfStatus] = useState<ShelfStatus | 'todos'>('planejado')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [shelfData, setShelfData] = useState<ShelfData>({ lists: [], favoriteBookIds: [] })
  const [shelfError, setShelfError] = useState<string | null>(null)
  const [shelfLoading, setShelfLoading] = useState(true)
  const [shelfSaving, setShelfSaving] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [selectedList, setSelectedList] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  
  // Estados do Formulário
  const [newTitle, setNewTitle] = useState('')
  const [newAuthor, setNewAuthor] = useState('')
  const [newCover, setNewCover] = useState('') 
  const [newFormat, setNewFormat] = useState('Físico')
  const [newOwned, setNewOwned] = useState(false)
  const [newPages, setNewPages] = useState<number | ''>('')
  const [newGenre, setNewGenre] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showImportPanel, setShowImportPanel] = useState(false)
  const [yearFilter, setYearFilter] = useState<string>('todos')
  const [parsingShelfFile, setParsingShelfFile] = useState(false)
  const [savingShelfImport, setSavingShelfImport] = useState(false)
  const [parsedShelfFileName, setParsedShelfFileName] = useState('')
  const [parsedShelfItems, setParsedShelfItems] = useState<Array<{ title: string; author?: string; pages?: number; year?: number; status?: string; genre?: string; selected: boolean }>>([])
  const [importDefaultStatus, setImportDefaultStatus] = useState<'planejado' | 'lendo' | 'lido' | 'abandonado'>('planejado')
  const [importReadYear, setImportReadYear] = useState<number>(() => new Date().getFullYear())
  const [importOwnedPhysical, setImportOwnedPhysical] = useState(true)
  const shelfFileInputRef = useRef<HTMLInputElement>(null)

  const [isUpdating, setIsUpdating] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [bookToEdit, setBookToEdit] = useState<any>(null)

  // Estados da Busca Google Books
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const coverFileInputRef = useRef<HTMLInputElement>(null)

  const theme = THEMES[activeTheme] || THEMES.light
  const isDark = false
  const editorial = {
    bg: theme.bg,
    text: theme.text,
    accent: theme.primary,
    card: theme.card,
    border: isDark ? `${theme.primary}35` : `${theme.primary}22`,
    subtle: isDark ? 'rgba(245, 245, 245, 0.55)' : 'rgba(74, 68, 63, 0.45)',
  }

  // Busca no Google Books conforme digita
  useEffect(() => {
    if (newTitle.length < 3) {
      setSuggestions([])
      setShowSuggestions(false)
      return
    }
    const delayDebounceFn = setTimeout(async () => {
      try {
        const books = await searchBooks(newTitle)
        setSuggestions(books)
        setShowSuggestions(true)
      } catch (err) {
        console.error("Erro na busca", err)
        setSuggestions([])
        setShowSuggestions(false)
      }
    }, 500)
    return () => clearTimeout(delayDebounceFn)
  }, [newTitle])

  const selectSuggestion = (book: any) => {
    setNewTitle(book.title || '')
    setNewAuthor(book.authors || '')
    setNewCover(book.cover || '')
    setNewPages(book.pages || '')
    setNewGenre(book.categories?.[0] || '')
    setShowSuggestions(false)
    toast.success("Dados importados do Google Books")
  }

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const base64 = event.target?.result as string
      setNewCover(base64)
      toast.success("Capa enviada com sucesso")
    }
    reader.readAsDataURL(file)
  }

  useEffect(() => {
    const savedTheme = localStorage.getItem('app-theme') as keyof typeof THEMES
    if (savedTheme && THEMES[savedTheme]) setActiveTheme(savedTheme)
    loadData()
  }, [session?.user?.email, currentYear])

  useEffect(() => {
    const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
    if (isDemo) {
      setShelfData(getDemoShelfData())
      setShelfLoading(false)
      setShelfError(null)
      return
    }
    if (!session?.user?.email) return
    const controller = new AbortController()
    setShelfData({ lists: [], favoriteBookIds: [] })
    setShelfLoading(true)
    setShelfError(null)
    getShelfData(controller.signal)
      .then(setShelfData)
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error(error)
        setShelfError('Não foi possível carregar listas e favoritos.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setShelfLoading(false)
      })
    return () => controller.abort()
  }, [session?.user?.email])

  const reloadShelf = async () => {
    setShelfLoading(true)
    try {
      setShelfData(await getShelfData())
      setShelfError(null)
    } catch (error) {
      console.error(error)
      setShelfError('Não foi possível carregar listas e favoritos.')
    } finally {
      setShelfLoading(false)
    }
  }

  const handleShelfAction = async (action: ShelfAction) => {
    const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
    if (isDemo) {
      toast.info('Modo demonstração: alteração simulada apenas na tela (nada foi salvo no banco).')
      return false
    }
    setShelfSaving(true)
    try {
      await updateShelf(action)
      await reloadShelf()
      return true
    } catch (error) {
      console.error(error)
      toast.error(error instanceof Error ? error.message : 'Erro ao atualizar a estante')
      return false
    } finally {
      setShelfSaving(false)
    }
  }

  const loadData = async () => {
    const isDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
    if (isDemo) {
      setBooks(getDemoBooks(currentYear))
      setLoading(false)
      setLoadError(null)
      return
    }
    const userEmail = session?.user?.email
    if (!userEmail) return
    setLoading(true)
    setLoadError(null)
    try {
      const response: any = await getReadingData(userEmail, currentYear, false, undefined, undefined, true)
      const booksList = Array.isArray(response) ? response : response?.data || []
      setBooks(booksList)
    } catch (error) {
      console.error(error)
      setLoadError('Não foi possível carregar sua estante. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const availableYears = useMemo(() => {
    const years = new Set<number>()
    const nowY = new Date().getFullYear()
    for (let y = nowY; y >= nowY - 12; y--) years.add(y)
    books.forEach((b) => {
      if (b.year && Number(b.year) >= 1950) years.add(Number(b.year))
    })
    return Array.from(years).sort((a, b) => b - a)
  }, [books])

  const shelfBooks = useMemo(() => books.filter((book) => {
    const matchesStatus = shelfStatus === 'todos' || getShelfStatus(book.status, book.end_date) === shelfStatus
    const matchesYear = yearFilter === 'todos' || String(book.year || '') === yearFilter
    const matchesFavorite = !favoritesOnly || shelfData.favoriteBookIds.includes(Number(book.id))
    const matchesList = !selectedList || shelfData.lists.some((list) => String(list.id) === selectedList && list.bookIds.includes(Number(book.id)))
    return matchesStatus && matchesYear && matchesFavorite && matchesList
  }), [books, shelfStatus, yearFilter, favoritesOnly, selectedList, shelfData])
  const shelfTabs: { value: ShelfStatus | 'todos'; label: string }[] = [
    { value: 'todos', label: 'Todos' },
    { value: 'planejado', label: 'Não lidos' },
    { value: 'lendo', label: 'Lendo' },
    { value: 'lido', label: 'Lidos' },
    { value: 'abandonado', label: 'Abandonados' },
    ...(books.some((book) => getShelfStatus(book.status, book.end_date) === 'sem-status')
      ? [{ value: 'sem-status' as const, label: 'Sem status' }]
      : []),
  ]

  const handleDelete = async (bookName: string) => {
    if (!session?.user?.email) return
    if (!window.confirm(`Excluir "${bookName}" da sua estante?`)) return
    setLoading(true)
    try {
      await deleteReading(session.user.email, bookName)
      toast.success('Livro removido da estante')
      await Promise.all([loadData(), reloadShelf()])
    } catch (err) {
      toast.error('Erro ao remover o livro')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleQuickStatusChange = async (
    book: any,
    nextStatus: 'planejado' | 'lendo' | 'lido' | 'abandonado',
    targetYear?: number
  ) => {
    if (!session?.user?.email) return
    try {
      await setReadingStatus(session.user.email, book.book_name, nextStatus, targetYear || Number(book.year) || currentYear)
      toast.success(
        nextStatus === 'abandonado'
          ? 'Marcado como abandonado'
          : nextStatus === 'lido'
            ? `Marcado como lido em ${targetYear || Number(book.year) || currentYear}`
            : nextStatus === 'lendo'
              ? 'Marcado como lendo agora'
              : 'Marcado como não lido na estante'
      )
      await loadData()
    } catch (err) {
      toast.error('Erro ao atualizar status')
      console.error(err)
    }
  }

  const handleShelfFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setParsingShelfFile(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/calendario/parse-shelf-file', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Erro ao ler o arquivo')
        return
      }
      if (!data.items || data.items.length === 0) {
        toast.error('Nenhum livro encontrado no arquivo.')
        return
      }
      setParsedShelfFileName(data.fileName || file.name)
      setParsedShelfItems(data.items.map((it: any) => ({ ...it, selected: true })))
      toast.success(`${data.items.length} livro(s) encontrado(s)! Revise e clique em salvar.`)
    } catch {
      toast.error('Falha ao processar o arquivo.')
    } finally {
      setParsingShelfFile(false)
      if (shelfFileInputRef.current) shelfFileInputRef.current.value = ''
    }
  }

  const handleConfirmShelfImport = async () => {
    const selected = parsedShelfItems.filter((it) => it.selected && it.title.trim())
    if (selected.length === 0 || !session?.user?.email) {
      toast.error('Selecione ao menos um livro para salvar.')
      return
    }
    setSavingShelfImport(true)
    try {
      const res = await fetch('/api/calendario/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'estante-fisica',
          fileName: parsedShelfFileName || 'estante',
          duplicateMode: 'skip',
          items: selected.map((it) => ({
            title: it.title,
            author: it.author,
            pages: it.pages || 0,
            genre: it.genre,
            status: it.status && it.status !== 'planejado' ? it.status : importDefaultStatus,
            year: it.year || (importDefaultStatus === 'lido' ? importReadYear : currentYear),
            format: importOwnedPhysical ? 'Físico' : undefined,
            owned: importOwnedPhysical,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Erro ao salvar estante')
        return
      }
      invalidateReadingDataCache(session.user.email)
      toast.success(`${data.importedCount || selected.length} livro(s) salvo(s) na sua estante!`)
      setParsedShelfItems([])
      setShowImportPanel(false)
      await loadData()
    } catch {
      toast.error('Erro ao salvar livros na estante.')
    } finally {
      setSavingShelfImport(false)
    }
  }

  const handleStartReading = async (book: any) => {
    if (!session?.user?.email) return
    setLoading(true)
    try {
      const now = new Date()
      const dateFormatted = now.toISOString()
      const yearValue = now.getFullYear()
      const monthValue = now.getMonth() + 1
      const dayValue = now.getDate()

      await saveReadingDay(
        session.user.email,
        yearValue,
        monthValue,
        dayValue,
        dateFormatted,
        dateFormatted,
        book.book_name,
        'START_READING',
        book.cover_url || book.cover || '',
        book.author_name || book.author || '',
        book.genre || '',
        Number(book.total_pages || book.pages || 0)
      )
      toast.success('Leitura iniciada!')
      await loadData()
    } catch (err) {
      toast.error('Erro ao iniciar leitura')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleFinishReading = async (book: any) => {
    if (!session?.user?.email) return
    setLoading(true)
    try {
      const now = new Date()
      const dateFormatted = now.toISOString()
      await saveReadingDay(
        session.user.email,
        now.getFullYear(),
        now.getMonth() + 1,
        now.getDate(),
        dateFormatted,
        dateFormatted,
        book.book_name,
        'FINISH_READING',
        book.cover_url || book.cover || '',
        book.author_name || book.author || '',
        book.genre || '',
        Number(book.total_pages || book.pages || 0)
      )
      toast.success('Livro marcado como concluído!')
      await loadData()
    } catch (err) {
      toast.error('Erro ao concluir livro')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleEditBook = (book: any) => {
    setBookToEdit(book)
    setEditDialogOpen(true)
  }

  const handleUpdateBook = async (data: any) => {
    if (!session?.user?.email || !bookToEdit) return
    setLoading(true)
    try {
      await editReading(session.user.email, bookToEdit.book_name, {
        bookName: data.newName,
        author: data.author || bookToEdit.author_name || bookToEdit.author || '',
        pages: Number(data.pages || bookToEdit.total_pages || bookToEdit.pages || 0),
        coverUrl: data.cover_url || bookToEdit.cover_url || bookToEdit.cover || '',
        genre: data.genre || bookToEdit.genre || '',
        format: data.format || bookToEdit.format || 'Físico',
        owned: data.owned !== undefined ? data.owned : (bookToEdit.owned || false),
        status: data.status || bookToEdit.status || undefined,
        year: data.year || bookToEdit.year || undefined,
        startDate: data.startDate !== undefined ? (data.startDate || '') : (bookToEdit.start_date ?? bookToEdit.startDate ?? undefined),
        endDate: data.endDate !== undefined ? (data.endDate || '') : (bookToEdit.end_date ?? bookToEdit.endDate ?? undefined),
      })
      toast.success('Dados do livro atualizados!')
      await loadData()
    } catch (err) {
      toast.error('Erro ao salvar edição')
      console.error(err)
    } finally {
      setLoading(false)
      setEditDialogOpen(false)
      setBookToEdit(null)
    }
  }

  const handleAddPlanned = async () => {
    if (!newTitle || !session?.user?.email) return toast.error('Título é obrigatório')
    setIsAdding(true)
    try {
      await planReading(
        session.user.email,
        newTitle,
        newAuthor || undefined,
        new Date().toISOString(),
        currentYear,
        new Date().getMonth() + 1,
        newCover,
        Number(newPages) || 0,
        newFormat,
        newOwned,
        undefined,
        newGenre || undefined
      )
      toast.success('Adicionado aos planejados!')
      setNewTitle(''); setNewAuthor(''); setNewCover(''); setNewPages(''); setNewOwned(false); setNewFormat('Físico'); setNewGenre('')
      await loadData()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar'
      toast.error(message)
      console.error(err)
    } finally { setIsAdding(false) }
  }

  if (status === 'loading') return <div className="flex min-h-screen items-center justify-center font-serif italic" style={{ backgroundColor: editorial.bg, color: editorial.accent }}><Loader2 className="animate-spin" /></div>

  if (status === 'unauthenticated') return <div className="flex min-h-screen flex-col items-center justify-center gap-4 font-serif italic" style={{ backgroundColor: editorial.bg, color: editorial.text }}>Entre na sua conta para acessar a estante. <Link href="/calendario" className="underline">Ir para o início</Link></div>

  return (
    <div className="caderno-route papel-amassado-bg min-h-screen overflow-x-hidden pb-20 text-[#122D34]">
      <CadernoPageHeader eyebrow="CADERNO DE LEITURAS · SUA BIBLIOTECA" title="Minha estante" description="Organize o que está lendo, o que já leu e as histórias que quer começar." />
      <CalendarioAppBar />
      <main className="mx-auto max-w-5xl px-3 sm:px-4 md:px-8 relative z-10 space-y-6">

        {/* BARRA DE AÇÃO + FILTROS PRINCIPAIS */}
        <div className="papel-amassado-card rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar estante por status">
              {shelfTabs.map((tab) => {
                const active = shelfStatus === tab.value
                const count = tab.value === 'todos' ? books.length : books.filter((book) => getShelfStatus(book.status, book.end_date) === tab.value).length
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setShelfStatus(tab.value)}
                    className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition-all ${
                      active
                        ? 'bg-[#2E6F73] text-white shadow-sm'
                        : 'bg-white border border-[#2E6F73]/15 text-[#122D34]/80 hover:bg-[#D5EFED]/60'
                    }`}
                  >
                    {tab.label} <span className={`ml-1 ${active ? 'text-white/80' : 'text-[#2E6F73]'}`}>({count})</span>
                  </button>
                )
              })}

              <select
                aria-label="Filtrar por ano"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="rounded-full border border-[#2E6F73]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#122D34]"
              >
                <option value="todos">Todos os anos</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    Ano {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowImportPanel((v) => !v)
                  setShowAddForm(false)
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#2E6F73]/25 bg-white px-4 py-2.5 text-xs font-extrabold text-[#2E6F73] shadow-xs transition hover:bg-[#D5EFED]/60"
              >
                {showImportPanel ? <X size={14} /> : <FileSpreadsheet size={14} />}
                {showImportPanel ? 'Fechar envio' : 'Subir estante (PDF, CSV, Excel)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v)
                  setShowImportPanel(false)
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[#C88196] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
              >
                {showAddForm ? <X size={14} /> : <BookOpen size={14} />}
                {showAddForm ? 'Fechar formulário' : 'Adicionar livro'}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showImportPanel && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-t border-[#122D34]/10 pt-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#2E6F73]">
                      Importar lista da estante física
                    </p>
                    <p className="text-xs text-[#122D34]/70">
                      Envie sua planilha (.xlsx, .xls, .csv) ou lista em .pdf com os livros que você tem em casa.
                    </p>
                  </div>
                  <label className="cursor-pointer inline-flex items-center gap-2 rounded-full bg-[#2E6F73] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#23575b]">
                    {parsingShelfFile ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {parsingShelfFile ? 'Lendo arquivo...' : 'Escolher PDF, CSV ou Excel'}
                    <input
                      ref={shelfFileInputRef}
                      type="file"
                      accept=".pdf,.csv,.xlsx,.xls,.txt"
                      className="hidden"
                      onChange={handleShelfFileSelect}
                    />
                  </label>
                </div>

                {parsedShelfItems.length > 0 && (
                  <div className="space-y-3 rounded-2xl border border-[#2E6F73]/15 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-extrabold text-[#122D34]">
                        {parsedShelfFileName}: {parsedShelfItems.filter((i) => i.selected).length} de {parsedShelfItems.length} livro(s) selecionado(s)
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          aria-label="Status padrão da importação"
                          value={importDefaultStatus}
                          onChange={(e) => setImportDefaultStatus(e.target.value as any)}
                          className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-3 py-1.5 font-bold text-[#122D34]"
                        >
                          <option value="planejado">Não lidos (Na estante)</option>
                          <option value="lido">Lidos</option>
                          <option value="lendo">Lendo agora</option>
                          <option value="abandonado">Abandonados</option>
                        </select>

                        {importDefaultStatus === 'lido' && (
                          <select
                            aria-label="Ano de leitura"
                            value={importReadYear}
                            onChange={(e) => setImportReadYear(Number(e.target.value))}
                            className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-3 py-1.5 font-bold text-[#122D34]"
                          >
                            {availableYears.map((y) => (
                              <option key={y} value={y}>
                                Lido em {y}
                              </option>
                            ))}
                          </select>
                        )}

                        <label className="inline-flex items-center gap-1.5 font-bold text-[#2E6F73] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={importOwnedPhysical}
                            onChange={(e) => setImportOwnedPhysical(e.target.checked)}
                            className="h-4 w-4 accent-[#2E6F73]"
                          />
                          Estante física (Tenho)
                        </label>
                      </div>
                    </div>

                    <div className="max-h-56 overflow-y-auto divide-y divide-black/5 border rounded-xl">
                      {parsedShelfItems.map((item, idx) => (
                        <label key={idx} className="flex items-center gap-3 px-3 py-2 text-xs hover:bg-[#F2FAF9] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              setParsedShelfItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, selected: e.target.checked } : row))
                              )
                            }
                            className="h-4 w-4 accent-[#2E6F73]"
                          />
                          <span className="font-bold text-[#122D34] min-w-0 flex-1 truncate">{item.title}</span>
                          {item.author && <span className="text-[#122D34]/60 truncate max-w-[110px] sm:max-w-[180px]">{item.author}</span>}
                          {item.year && <span className="text-[11px] font-bold text-[#2E6F73]">{item.year}</span>}
                        </label>
                      ))}
                    </div>

                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={() => setParsedShelfItems([])}
                      >
                        Limpar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingShelfImport}
                        onClick={handleConfirmShelfImport}
                        className="rounded-full bg-[#2E6F73] px-5 text-white hover:bg-[#23575b]"
                      >
                        {savingShelfImport ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Check size={14} className="mr-1.5" />}
                        Salvar na estante
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showAddForm && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-t border-[#122D34]/10 pt-4 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 relative">
                  <div className="relative">
                    <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Título (busca automática)</label>
                    <div className="relative mt-1">
                      <Search className="absolute left-3.5 top-3 text-[#2E6F73]/50" size={16} />
                      <input
                        value={newTitle}
                        onChange={e => setNewTitle(e.target.value)}
                        className="w-full rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 pl-10 outline-none text-sm focus:border-[#2E6F73]"
                        placeholder="Digite para buscar..."
                      />
                    </div>

                    <AnimatePresence>
                      {showSuggestions && suggestions.length > 0 && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute z-50 left-0 right-0 mt-2 border border-[#2E6F73]/15 bg-white shadow-2xl rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
                          {suggestions.map((s, i) => (
                            <div key={i} onClick={() => selectSuggestion(s)} className="p-3 hover:bg-[#F2FAF9] cursor-pointer flex gap-3 border-b border-black/5 last:border-0">
                              <img src={s.cover || 'https://via.placeholder.com/80x120'} className="h-10 w-8 object-cover rounded-md shadow-xs" alt="" />
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-[#122D34] truncate">{s.title}</p>
                                <p className="text-xs text-[#122D34]/60 truncate">{s.authors}</p>
                              </div>
                            </div>
                          ))}
                          <button type="button" onClick={() => setShowSuggestions(false)} className="w-full p-2 text-[10px] uppercase font-extrabold text-center bg-[#F2FAF9] text-[#2E6F73]">Fechar sugestões</button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Autor</label>
                    <input value={newAuthor} onChange={e => setNewAuthor(e.target.value)} className="mt-1 w-full rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 px-3.5 outline-none text-sm focus:border-[#2E6F73]" placeholder="Manual ou automático" />
                  </div>

                  <div>
                    <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Gênero</label>
                    <input value={newGenre} onChange={e => setNewGenre(e.target.value)} className="mt-1 w-full rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 px-3.5 outline-none text-sm focus:border-[#2E6F73]" placeholder="Ex: Romance, Fantasia" />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Link da capa ou upload</label>
                    <div className="mt-1 flex gap-2">
                      <input
                        value={newCover}
                        onChange={e => setNewCover(e.target.value)}
                        className="min-w-0 flex-1 rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 px-3.5 outline-none text-sm focus:border-[#2E6F73]"
                        placeholder="https://..."
                      />
                      <input ref={coverFileInputRef} type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
                      <Button
                        type="button"
                        variant="outline"
                        className="shrink-0 rounded-2xl border-[#2E6F73]/20 bg-white px-4 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]/60"
                        onClick={() => coverFileInputRef.current?.click()}
                      >
                        <Upload size={15} className="mr-1.5" /> Capa
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Tipo</label>
                      <select value={newFormat} onChange={e => setNewFormat(e.target.value)} className="mt-1 w-full rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 px-3 outline-none text-sm font-medium">
                        <option>Físico</option><option>E-book</option><option>Audiolivro</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2E6F73] ml-1">Páginas</label>
                      <input type="number" value={newPages} onChange={e => setNewPages(e.target.value ? Number(e.target.value) : '')} className="mt-1 w-full rounded-2xl border border-[#2E6F73]/15 bg-white p-2.5 px-3 outline-none text-sm" placeholder="0" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setNewOwned(!newOwned)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold border transition ${
                      newOwned
                        ? 'border-[#2E6F73] bg-[#D5EFED] text-[#2E6F73]'
                        : 'border-[#2E6F73]/15 bg-white text-[#122D34]/70'
                    }`}
                  >
                    {newOwned ? <Check size={14} /> : <BookIcon size={14} />}
                    {newOwned ? 'Já tenho este livro' : 'Ainda não tenho'}
                  </button>

                  <Button
                    type="button"
                    onClick={handleAddPlanned}
                    disabled={isAdding}
                    className="rounded-full bg-[#2E6F73] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-[#23575b]"
                  >
                    {isAdding ? <Loader2 className="animate-spin" size={15} /> : 'Salvar na estante'}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* LISTAS E FAVORITOS */}
        <section className="papel-amassado-card rounded-3xl p-4 sm:p-5 space-y-3" aria-label="Listas e favoritos">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={favoritesOnly}
                disabled={shelfLoading || !!shelfError}
                onClick={() => { setFavoritesOnly(!favoritesOnly); setShelfStatus('todos') }}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold border transition ${
                  favoritesOnly
                    ? 'border-[#C88196] bg-[#C88196]/15 text-[#9B536A]'
                    : 'border-[#2E6F73]/15 bg-white text-[#122D34]/80 hover:bg-[#F2FAF9]'
                }`}
              >
                <Heart size={14} fill={favoritesOnly ? 'currentColor' : 'none'} className="text-[#C88196]" />
                Favoritos ({shelfData.favoriteBookIds.length})
              </button>

              <select
                aria-label="Filtrar por lista"
                value={selectedList}
                disabled={shelfLoading || !!shelfError}
                onChange={(event) => { setSelectedList(event.target.value); setShelfStatus('todos') }}
                className="rounded-full border border-[#2E6F73]/15 bg-white px-4 py-2 text-xs font-bold text-[#122D34]"
              >
                <option value="">Todas as listas</option>
                {shelfData.lists.map((list) => <option key={list.id} value={list.id}>{list.name} ({list.bookIds.length})</option>)}
              </select>

              {selectedList && (
                <button
                  type="button"
                  disabled={shelfSaving}
                  onClick={async () => {
                    const list = shelfData.lists.find((item) => String(item.id) === selectedList)
                    if (!list || !window.confirm(`Excluir a lista "${list.name}"? Os livros serão mantidos na estante.`)) return
                    if (await handleShelfAction({ action: 'delete-list', listId: list.id })) setSelectedList('')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={13} /> Excluir lista
                </button>
              )}
            </div>

            <form
              className="flex w-full sm:w-auto sm:flex-1 sm:min-w-[220px] sm:max-w-sm gap-2"
              onSubmit={async (event) => {
                event.preventDefault()
                const name = newListName.trim()
                if (!name) return
                if (await handleShelfAction({ action: 'create-list', name })) setNewListName('')
              }}
            >
              <label htmlFor="shelf-list-name" className="sr-only">Nome da nova lista</label>
              <input
                id="shelf-list-name"
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                maxLength={80}
                required
                placeholder="Criar nova lista..."
                className="min-w-0 flex-1 rounded-full border border-[#2E6F73]/15 bg-white px-4 py-2 text-xs outline-none focus:border-[#2E6F73]"
              />
              <Button type="submit" disabled={shelfSaving || shelfLoading || !!shelfError} className="rounded-full bg-[#2E6F73] px-4 text-xs font-extrabold text-white hover:bg-[#23575b]">
                Criar
              </Button>
            </form>
          </div>
          {shelfError && <p role="alert" className="text-xs font-bold text-rose-600">{shelfError} <button type="button" className="underline" onClick={reloadShelf}>Tentar novamente</button></p>}
        </section>

        {loadError && <p role="alert" className="text-sm font-bold text-rose-600">{loadError} <button type="button" className="underline" onClick={loadData}>Tentar novamente</button></p>}
        {loading && (
          <div className="flex items-center justify-center py-10 text-sm font-bold text-[#2E6F73]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando estante...
          </div>
        )}
        {!loading && !loadError && shelfBooks.length === 0 && (
          <div className="papel-amassado-card rounded-3xl p-10 text-center space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-[#2E6F73]/50" />
            <p className="text-sm font-bold text-[#122D34]/75">Nenhum livro nesta prateleira ainda.</p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6F73] px-5 py-2 text-xs font-extrabold text-white"
            >
              Adicionar primeiro livro
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence>
            {!loading && !loadError && shelfBooks.map((book) => {
              const isFav = shelfData.favoriteBookIds.includes(Number(book.id))
              const statusCode = getShelfStatus(book.status, book.end_date)
              const statusLabel = shelfTabs.find((tab) => tab.value === statusCode)?.label
              return (
                <motion.div
                  key={book.id || book.book_name}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="min-w-0 w-full"
                >
                  <Card className="papel-amassado-card p-3.5 sm:p-5 rounded-3xl h-full w-full min-w-0 overflow-hidden flex flex-col justify-between gap-4 transition-all hover:shadow-md">
                    <div className="flex gap-3 sm:gap-4 min-w-0">
                      <img
                        src={book.cover_url || book.cover || 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=300&auto=format&fit=crop'}
                        className="h-28 w-20 sm:h-36 sm:w-24 rounded-xl object-cover shadow-md border border-black/10 shrink-0"
                        alt={book.book_name}
                      />
                      <div className="min-w-0 flex-1 flex flex-col justify-between">
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <h3 className="min-w-0 flex-1 font-extrabold text-sm sm:text-base leading-snug break-words text-[#122D34]">{book.book_name}</h3>
                            <button
                              type="button"
                              disabled={shelfSaving || shelfLoading || !!shelfError}
                              aria-label={`${isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}: ${book.book_name}`}
                              aria-pressed={isFav}
                              onClick={() => handleShelfAction({ action: 'set-favorite', bookId: Number(book.id), included: !isFav })}
                              className="shrink-0 rounded-full p-1.5 text-[#C88196] hover:bg-[#C88196]/10 disabled:opacity-50"
                            >
                              <Heart size={16} fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                          <p className="text-xs text-[#122D34]/65 break-words mt-0.5">{book.author_name || 'Autor desconhecido'}</p>

                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              statusCode === 'lido'
                                ? 'bg-[#C88196]/15 text-[#9B536A]'
                                : statusCode === 'lendo'
                                  ? 'bg-[#D5EFED] text-[#2E6F73]'
                                  : statusCode === 'abandonado'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-[#F2FAF9] text-[#122D34]/75 border border-[#2E6F73]/15'
                            }`}>
                              {statusCode === 'lido' && book.year ? `Lido em ${book.year}` : statusLabel}
                            </span>
                            <span className="rounded-full bg-[#F2FAF9] px-2.5 py-0.5 text-[10px] font-bold text-[#2E6F73]">
                              {book.format || 'Físico'}
                            </span>
                            {book.owned ? (
                              <span className="rounded-full bg-[#E5F4F3] px-2.5 py-0.5 text-[10px] font-bold text-[#2E6F73]">
                                Tenho
                              </span>
                            ) : null}
                          </div>

                          {/* Troca rápida de status e ano de leitura */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <select
                              aria-label={`Status de ${book.book_name}`}
                              value={statusCode === 'sem-status' ? 'planejado' : statusCode}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  book,
                                  e.target.value as 'planejado' | 'lendo' | 'lido' | 'abandonado',
                                  Number(book.year) || currentYear
                                )
                              }
                              className="max-w-full min-w-0 rounded-full border border-[#2E6F73]/20 bg-white px-2.5 py-1 text-[11px] font-bold text-[#122D34]"
                            >
                              <option value="planejado">Não lido</option>
                              <option value="lendo">Lendo</option>
                              <option value="lido">Lido</option>
                              <option value="abandonado">Abandonado</option>
                            </select>

                            {statusCode === 'lido' && (
                              <select
                                aria-label={`Ano em que leu ${book.book_name}`}
                                value={Number(book.year) || currentYear}
                                onChange={(e) => handleQuickStatusChange(book, 'lido', Number(e.target.value))}
                                className="max-w-full min-w-0 rounded-full border border-[#C88196]/30 bg-[#C88196]/10 px-2.5 py-1 text-[11px] font-bold text-[#9B536A]"
                              >
                                {availableYears.map((y) => (
                                  <option key={y} value={y}>
                                    {y}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>

                        <details className="mt-2 text-xs">
                          <summary className="cursor-pointer font-bold text-[#2E6F73] hover:underline">Adicionar a listas</summary>
                          <div className="mt-2 space-y-1.5 rounded-xl bg-white p-2.5 border border-[#2E6F73]/15">
                            {shelfData.lists.length === 0 && <p className="text-[11px] opacity-65">Crie uma lista acima.</p>}
                            {shelfData.lists.map((list) => (
                              <label key={list.id} className="flex items-center gap-2 text-xs font-medium">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 appearance-auto accent-[#2E6F73]"
                                  checked={list.bookIds.includes(Number(book.id))}
                                  disabled={shelfSaving || shelfLoading || !!shelfError}
                                  onChange={(event) => handleShelfAction({ action: 'set-list-book', listId: list.id, bookId: Number(book.id), included: event.target.checked })}
                                />
                                {list.name}
                              </label>
                            ))}
                          </div>
                        </details>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[#122D34]/10 pt-3">
                      {statusCode === 'planejado' && (
                        <Button
                          size="sm"
                          className="h-8 rounded-full bg-[#2E6F73] px-3.5 text-xs font-bold text-white hover:bg-[#23575b]"
                          onClick={() => handleStartReading(book)}
                        >
                          <Play size={13} className="mr-1" /> Iniciar
                        </Button>
                      )}
                      {(statusCode === 'planejado' || statusCode === 'lendo') && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-full border-[#2E6F73]/25 bg-white px-3.5 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]/60"
                          onClick={() => handleFinishReading(book)}
                        >
                          <Check size={13} className="mr-1" /> Concluir
                        </Button>
                      )}
                      {statusCode === 'lido' && (
                        <Link
                          href={`/calendario/diario/${encodeURIComponent(book.book_name)}`}
                          className="inline-flex h-8 items-center rounded-full bg-[#C88196]/15 px-3.5 text-xs font-extrabold text-[#9B536A] hover:bg-[#C88196]/25"
                        >
                          Ver diário
                        </Link>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-full border-[#2E6F73]/20 bg-white px-3 text-xs font-bold text-[#122D34]"
                        onClick={() => handleEditBook(book)}
                      >
                        <Edit3 size={13} className="mr-1" /> Editar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="ml-auto h-8 rounded-full border-rose-200 bg-white px-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                        onClick={() => handleDelete(book.book_name)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>

        <EditBookDialog
          open={editDialogOpen}
          onClose={() => setEditDialogOpen(false)}
          bookName={bookToEdit?.book_name || ''}
          bookData={{
            author: bookToEdit?.author_name || bookToEdit?.author || '',
            pages: bookToEdit?.total_pages || bookToEdit?.pages || 0,
            rating: bookToEdit?.rating || 0,
            status: bookToEdit?.status || 'planejado',
            year: bookToEdit?.year || currentYear,
            notes: bookToEdit?.notes || '',
            genre: bookToEdit?.genre || '',
            categories: bookToEdit?.categories,
            format: bookToEdit?.format || 'Físico',
            owned: bookToEdit?.owned || false,
            cover_url: bookToEdit?.cover_url || bookToEdit?.cover || ''
          }}
          onSave={handleUpdateBook}
        />
      </main>
    </div>
  )
}