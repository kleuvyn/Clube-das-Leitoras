"use client"

import { useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Search, Loader2, BookOpen, User, FileText, Upload, ImageIcon } from "lucide-react"
import { searchBooks, type BookSearchResult } from "@/lib/calendario-google-books"

interface BookSearchDialogProps {
  open: boolean
  onClose: () => void
  onSelectBook: (book: BookSearchResult & { cover?: string }) => void
  initialQuery?: string
}

export function BookSearchDialog({ open, onClose, onSelectBook, initialQuery = "" }: BookSearchDialogProps) {
  const [mode, setMode] = useState<"search" | "manual">("search")
  const [query, setQuery] = useState(initialQuery)
  const [results, setResults] = useState<BookSearchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedCover, setSelectedCover] = useState<string>("")
  const [manualTitle, setManualTitle] = useState("")
  const [manualAuthor, setManualAuthor] = useState("")
  const [manualPages, setManualPages] = useState("")
  const [manualGenre, setManualGenre] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resetState = (nextQuery = "") => {
    setMode("search")
    setQuery(nextQuery)
    setResults([])
    setSearchError(null)
    setSelectedCover("")
    setManualTitle(nextQuery)
    setManualAuthor("")
    setManualPages("")
    setManualGenre("")
  }

  useEffect(() => {
    if (open) {
      resetState(initialQuery)
    } else {
      resetState("")
    }
  }, [open, initialQuery])

  useEffect(() => {
    if (mode !== "search") return

    if (!query) {
      setResults([])
      setSearchError(null)
      return
    }

    if (query.length < 3) {
      setResults([])
      setSearchError(null)
      return
    }

    const timeoutId = setTimeout(async () => {
      setIsLoading(true)
      setSearchError(null)
      try {
        const books = await searchBooks(query)
        setResults(books)
      } catch (error) {
        console.error("Erro na busca de livros:", error)
        setResults([])
        setSearchError("Não foi possível buscar livros. Tente novamente mais tarde.")
      } finally {
        setIsLoading(false)
      }
    }, 500)

    return () => clearTimeout(timeoutId)
  }, [query, mode])

  const handleSelect = (book: BookSearchResult) => {
    onSelectBook({
      ...book,
      cover: selectedCover || book.cover,
    })
    onClose()
    resetState("")
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        const base64 = event.target?.result as string
        setSelectedCover(base64)
      }
      reader.readAsDataURL(file)
    }
  }

  const openManualForm = () => {
    setManualTitle((current) => current.trim() || query.trim())
    setMode("manual")
  }

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTitle = manualTitle.trim()
    if (!cleanTitle) return

    const parsedPages = Number(manualPages)
    const cleanGenre = manualGenre.trim()

    onSelectBook({
      title: cleanTitle,
      authors: manualAuthor.trim(),
      cover: selectedCover.trim(),
      pages: Number.isFinite(parsedPages) && parsedPages > 0 ? Math.round(parsedPages) : 0,
      isbn: "",
      description: "",
      categories: cleanGenre ? [cleanGenre] : [],
    })
    onClose()
    resetState("")
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <BookOpen className="text-primary" />
            {mode === "manual" ? "Cadastrar Livro Manualmente" : "Buscar Livro"}
          </DialogTitle>
          <DialogDescription>
            {mode === "manual"
              ? "Preencha os dados do livro que você está lendo ou quer planejar"
              : "Digite o título do livro, escolha uma opção da busca ou cadastre manualmente"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 border-b border-slate-200 pb-3">
          <Button
            type="button"
            size="sm"
            variant={mode === "search" ? "default" : "outline"}
            onClick={() => setMode("search")}
            className="gap-1.5"
          >
            <Search size={14} />
            Buscar no Google Livros
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "manual" ? "default" : "outline"}
            onClick={openManualForm}
            className="gap-1.5"
          >
            <FileText size={14} />
            Cadastrar manualmente
          </Button>
        </div>

        <div className="space-y-4">
          {mode === "search" ? (
            <>
              {/* Campo de busca */}
              <div className="relative">
                <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Digite o nome do livro, autor ou ISBN..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-10 h-12 text-base"
                  autoFocus
                />
                {isLoading && (
                  <Loader2 className="absolute right-3 top-3 h-5 w-5 animate-spin text-primary" />
                )}
              </div>

              {/* Upload de capa local (opcional) */}
              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
                <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer mb-2">
                  <ImageIcon size={14} className="text-primary" />
                  Capa do livro (opcional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                {selectedCover ? (
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-16 rounded border border-slate-300 overflow-hidden">
                      <img
                        src={selectedCover}
                        alt="Capa selecionada"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex gap-2 flex-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 gap-1"
                      >
                        <Upload size={12} />
                        Trocar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedCover("")}
                        className="text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                      >
                        ✕
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full gap-2"
                  >
                    <Upload size={14} />
                    Selecionar imagem
                  </Button>
                )}
              </div>

              {/* Resultados */}
              <ScrollArea className="h-100 pr-4">
                {searchError && (
                  <div className="text-center py-12 space-y-4">
                    <p className="text-rose-700">{searchError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={openManualForm}
                      className="gap-2"
                    >
                      <FileText size={16} />
                      {query.trim() ? `Cadastrar "${query.trim()}" manualmente` : "Cadastrar livro manualmente"}
                    </Button>
                  </div>
                )}
                {results.length === 0 && query.length >= 3 && !isLoading && !searchError && (
                  <div className="text-center py-12 space-y-4">
                    <p className="text-muted-foreground">Nenhum livro encontrado</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={openManualForm}
                      className="gap-2"
                    >
                      <FileText size={16} />
                      Cadastrar "{query}" manualmente
                    </Button>
                  </div>
                )}
                {results.length === 0 && query.length > 0 && query.length < 3 && !isLoading && !searchError && (
                  <div className="text-center py-12 space-y-4">
                    <p className="text-muted-foreground">Digite pelo menos 3 caracteres para iniciar a busca.</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={openManualForm}
                      className="gap-2"
                    >
                      <FileText size={16} />
                      Cadastrar "{query}" manualmente
                    </Button>
                  </div>
                )}

                <div className="space-y-3">
                  {results.map((book, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => handleSelect(book)}
                      className="w-full text-left flex gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-primary hover:bg-primary/5 cursor-pointer transition-all group"
                    >
                      {/* Capa */}
                      <div className="w-16 h-24 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 shadow-md">
                        {book.cover ? (
                          <img
                            src={book.cover}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <BookOpen className="text-slate-400" size={24} />
                        )}
                      </div>

                      {/* Informações */}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-base line-clamp-2 group-hover:text-primary transition-colors">
                          {book.title}
                        </h3>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <User size={14} />
                          <span className="line-clamp-1">{book.authors}</span>
                        </div>
                        {book.pages > 0 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {book.pages} páginas
                          </p>
                        )}
                        {book.categories.length > 0 && (
                          <div className="flex gap-1 mt-2 flex-wrap">
                            {book.categories.slice(0, 2).map((cat, i) => (
                              <span
                                key={i}
                                className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full"
                              >
                                {cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>

              {/* Botão adicionar manualmente */}
              <Button
                type="button"
                variant="ghost"
                onClick={openManualForm}
                className="w-full gap-2"
              >
                <FileText size={16} />
                {query.trim()
                  ? `Não encontrou? Cadastrar "${query.trim()}" manualmente`
                  : "Não encontrou no Google Livros? Cadastrar manualmente"}
              </Button>
            </>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="manual-book-title">Título do livro *</Label>
                <Input
                  id="manual-book-title"
                  placeholder="Ex.: O livro que estou lendo"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="manual-book-author">Autor(a)</Label>
                  <Input
                    id="manual-book-author"
                    placeholder="Ex.: Clarice Lispector"
                    value={manualAuthor}
                    onChange={(e) => setManualAuthor(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manual-book-pages">Total de páginas</Label>
                  <Input
                    id="manual-book-pages"
                    type="number"
                    min={0}
                    placeholder="Ex.: 280"
                    value={manualPages}
                    onChange={(e) => setManualPages(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="manual-book-genre">Gênero / Categoria</Label>
                <Input
                  id="manual-book-genre"
                  placeholder="Ex.: Romance, Fantasia, Não-ficção..."
                  value={manualGenre}
                  onChange={(e) => setManualGenre(e.target.value)}
                />
              </div>

              <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-3">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <ImageIcon size={14} className="text-primary" />
                  Capa do livro (opcional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <Input
                  placeholder="Cole a URL da imagem da capa (opcional)"
                  value={selectedCover.startsWith("data:") ? "" : selectedCover}
                  onChange={(e) => setSelectedCover(e.target.value)}
                />
                {selectedCover ? (
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-16 rounded border border-slate-300 overflow-hidden bg-white">
                      <img
                        src={selectedCover}
                        alt="Capa selecionada"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex gap-2 flex-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 gap-1"
                      >
                        <Upload size={12} />
                        Trocar imagem
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setSelectedCover("")}
                        className="text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                      >
                        Remover
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full gap-2"
                  >
                    <Upload size={14} />
                    Enviar imagem do dispositivo
                  </Button>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setMode("search")}>
                  Voltar para busca
                </Button>
                <Button type="submit" disabled={!manualTitle.trim()}>
                  Adicionar livro
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
