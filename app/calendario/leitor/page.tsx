"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import JSZip from "jszip";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Highlighter,
  Languages,
  List,
  Loader2,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ProgressModal } from "@/components/calendario/ProgressModal";
import { getReadingData } from "@/lib/calendario-api-client";
import { PROTECTED_AUTHORS, PUBLIC_DOMAIN_AUTHORS } from "@/lib/calendario-public-domain-authors";
import {
  deleteLocalBookFile,
  getLocalBookFile,
  listLocalBookFiles,
  saveLocalBookFile,
  updateLocalBookPosition,
  type LocalBookFile,
} from "@/lib/calendario-local-files";

type PaperTheme = "papel" | "aqua" | "duna" | "noite";
type ReaderFont = "sans" | "serif" | "mono";

interface EpubChapter {
  title: string;
  paragraphs: string[];
  images: string[];
}

interface HighlightItem {
  id: number;
  quote_text: string;
  note_text?: string;
  translated_text?: string;
  page_number?: number;
  percent?: number;
  color?: string;
  created_at: string;
}

const PAPER_STYLES: Record<PaperTheme, { label: string; bg: string; text: string; texture?: string }> = {
  papel: {
    label: "Papel natural",
    bg: "#F8F5EE",
    text: "#2B2623",
    texture: "url('https://www.transparenttextures.com/patterns/natural-paper.png')",
  },
  aqua: {
    label: "Aqua Suave",
    bg: "#F2FAF9",
    text: "#122D34",
  },
  duna: {
    label: "Areia (Duna)",
    bg: "#F4E9D8",
    text: "#3D2B1F",
    texture: "url('https://www.transparenttextures.com/patterns/sandpaper.png')",
  },
  noite: {
    label: "Noturno",
    bg: "#16181A",
    text: "#EAE6DF",
  },
};

function LeitorContent() {
  const searchParams = useSearchParams();
  const initialBookId = searchParams.get("bookId");

  const [library, setLibrary] = useState<Omit<LocalBookFile, "data">[]>([]);
  const [readingBooks, setReadingBooks] = useState<any[]>([]);
  const [loadingReadingBooks, setLoadingReadingBooks] = useState(true);
  const [progressBook, setProgressBook] = useState<any | null>(null);
  const [linkingTitle, setLinkingTitle] = useState<string | null>(null);
  const [activeBook, setActiveBook] = useState<LocalBookFile | null>(null);
  const [loadingBook, setLoadingBook] = useState(false);

  // Conteúdo processado e paginação estilo Kindle
  const [chapters, setChapters] = useState<EpubChapter[]>([]);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [pageInChapter, setPageInChapter] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Aparência do leitor
  const [paperTheme, setPaperTheme] = useState<PaperTheme>("papel");
  const [readerFont, setReaderFont] = useState<ReaderFont>("serif");
  const [fontSize, setFontSize] = useState(18);
  const [brightness, setBrightness] = useState(100);
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [convertingPdf, setConvertingPdf] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<{ file: File; customTitle?: string } | null>(null);
  const [licenseType, setLicenseType] = useState<"dominio-publico" | "creative-commons" | "autorizado">("dominio-publico");
  const [licenseConfirmed, setLicenseConfirmed] = useState(false);
  const [licenseCheckLoading, setLicenseCheckLoading] = useState(false);
  const [licenseCheckResult, setLicenseCheckResult] = useState<{
    status: "verified_public_domain" | "protected_recent" | "uncertain" | "unknown";
    matchedTitle?: string | null;
    matchedAuthors?: string[];
    publishedYear?: number | null;
    message?: string;
  } | null>(null);
  const [manualCheckQuery, setManualCheckQuery] = useState("");
  const [showPublicDomainModal, setShowPublicDomainModal] = useState(false);
  const [authorSearch, setAuthorSearch] = useState("");
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTouchTurnRef = useRef<number>(0);

  // Modo HQ / Mangá
  const [hqMode, setHqMode] = useState(false);
  const [hqZoom, setHqZoom] = useState(1);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  // Seleção, Tradução e Destaques
  const [selectedText, setSelectedText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [showHighlightsDrawer, setShowHighlightsDrawer] = useState(false);

  const readerBodyRef = useRef<HTMLDivElement>(null);
  const linkFileInputRef = useRef<HTMLInputElement>(null);

  const refreshLibrary = async () => {
    const items = await listLocalBookFiles();
    setLibrary(items);
    return items;
  };

  const loadReadingNow = async () => {
    setLoadingReadingBooks(true);
    try {
      const meRes = await fetch("/api/calendario/me", { cache: "no-store" });
      if (!meRes.ok) return;
      const me = await meRes.json();
      if (!me?.email) return;
      const res: any = await getReadingData(me.email, new Date().getFullYear(), false, undefined, undefined, true);
      const rows = Array.isArray(res) ? res : res?.data || [];
      const active = rows.filter((r: any) =>
        ["lendo", "reading", "in progress", "em andamento", "andamento"].includes(
          String(r.status || "").toLowerCase().trim()
        )
      );
      setReadingBooks(active);
    } catch {
      // ignore
    } finally {
      setLoadingReadingBooks(false);
    }
  };

  useEffect(() => {
    loadReadingNow();
    refreshLibrary().then((items) => {
      if (initialBookId) {
        openBook(initialBookId);
      } else if (items.length > 0 && searchParams.get("openLast") === "1") {
        openBook(items[0].id);
      }
    });
  }, [initialBookId]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const loadHighlights = async (bookTitle: string) => {
    try {
      const res = await fetch(`/api/calendario/highlights?bookName=${encodeURIComponent(bookTitle)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setHighlights(data.highlights || []);
      }
    } catch {
      // ignore
    }
  };

  const openBook = async (id: string) => {
    setLoadingBook(true);
    setSelectedText("");
    setTranslatedText("");
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl(null);
    }

    try {
      const book = await getLocalBookFile(id);
      if (!book) {
        toast.error("Arquivo não encontrado no aparelho.");
        return;
      }
      setActiveBook(book);
      loadHighlights(book.title);
// Tenta converter PDF para EPUB automaticamente para leitura estilo Kindle
        try {
          setConvertingPdf(true);
          const formData = new FormData();
          formData.append("file", new Blob([book.data], { type: "application/pdf" }), book.fileName || `${book.title}.pdf`);
          formData.append("title", book.title);
          const res = await fetch("/api/calendario/pdf-to-epub", { method: "POST", body: formData });
          if (res.ok) {
            const converted = await res.json();
            if (!converted.scanned && converted.epubBase64 && Array.isArray(converted.chapters) && converted.chapters.length > 0) {
              const binaryStr = atob(converted.epubBase64);
              const bytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
              const epubBuffer = bytes.buffer;
              const updatedBook: LocalBookFile = {
                ...book,
                fileType: "epub",
                fileName: book.fileName.replace(/\.pdf$/i, ".epub"),
                data: epubBuffer,
                size: epubBuffer.byteLength,
              };
              await saveLocalBookFile(updatedBook);
              await refreshLibrary();
              setActiveBook(updatedBook);
              setChapters(converted.chapters.map((c: any) => ({ title: c.title, paragraphs: c.paragraphs || [], images: [] })));
              setChapterIndex(Math.min(book.lastChapterIndex || 0, Math.max(0, converted.chapters.length - 1)));
              setPageInChapter(0);
              toast.success("PDF convertido para EPUB para leitura com páginas!");
              return;
            }
          }
        } catch {
          // fallback para PDF iframe
        } finally {
          setConvertingPdf(false);
        }

        
      if (book.fileType === "pdf") {
        const blob = new Blob([book.data], { type: "application/pdf" });
        setPdfUrl(URL.createObjectURL(blob));
        setChapters([]);
        return;
      }

      if (book.fileType === "txt") {
        const text = new TextDecoder("utf-8").decode(book.data);
        const rawParagraphs = text.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
        const chunkSize = 25;
        const parsedChapters: EpubChapter[] = [];
        for (let i = 0; i < rawParagraphs.length; i += chunkSize) {
          parsedChapters.push({
            title: `Parte ${parsedChapters.length + 1}`,
            paragraphs: rawParagraphs.slice(i, i + chunkSize),
            images: [],
          });
        }
        setChapters(parsedChapters.length ? parsedChapters : [{ title: book.title, paragraphs: [text], images: [] }]);
        setChapterIndex(Math.min(book.lastChapterIndex || 0, Math.max(0, parsedChapters.length - 1)));
        return;
      }

      // EPUB via JSZip
      const zip = await JSZip.loadAsync(book.data);
      const containerXml = await zip.file("META-INF/container.xml")?.async("text");
      let opfPath = "";
      if (containerXml) {
        const match = /full-path="([^"]+)"/i.exec(containerXml);
        if (match) opfPath = match[1];
      }
      if (!opfPath) {
        opfPath = Object.keys(zip.files).find((k) => k.endsWith(".opf")) || "";
      }

      const opfDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
      const opfText = opfPath ? await zip.file(opfPath)?.async("text") : "";

      const parser = new DOMParser();
      const opfDoc = opfText ? parser.parseFromString(opfText, "application/xml") : null;

      const manifestMap = new Map<string, string>();
      opfDoc?.querySelectorAll("manifest item").forEach((item) => {
        const itemId = item.getAttribute("id");
        const href = item.getAttribute("href");
        if (itemId && href) manifestMap.set(itemId, opfDir + href);
      });

      const spinePaths: string[] = [];
      opfDoc?.querySelectorAll("spine itemref").forEach((ref) => {
        const idref = ref.getAttribute("idref");
        if (idref && manifestMap.has(idref)) spinePaths.push(manifestMap.get(idref)!);
      });

      const htmlFiles =
        spinePaths.length > 0
          ? spinePaths
          : Object.keys(zip.files)
              .filter((f) => /\.(xhtml|html|htm)$/i.test(f))
              .sort();

      const parsed: EpubChapter[] = [];
      for (const path of htmlFiles) {
        const entry = zip.file(path);
        if (!entry) continue;
        const html = await entry.async("string");
        const doc = parser.parseFromString(html, "text/html");
        const title =
          doc.querySelector("h1, h2, h3, title")?.textContent?.trim() ||
          `Capítulo ${parsed.length + 1}`;
        const paragraphs = Array.from(doc.querySelectorAll("p, div, blockquote, li"))
          .map((el) => el.textContent?.trim() || "")
          .filter((t) => t.length > 0 && !t.includes("\n"));

        // Imagens (para HQs / mangás dentro de EPUB)
        const images: string[] = [];
        const imgs = Array.from(doc.querySelectorAll("img, image"));
        for (const img of imgs) {
          const src = img.getAttribute("src") || img.getAttribute("xlink:href") || "";
          if (!src) continue;
          const baseDir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
          const normalized = src.replace(/^\.\//, "");
          const imgFile = zip.file(`${baseDir}${normalized}`) || zip.file(normalized);
          if (imgFile) {
            const blob = await imgFile.async("blob");
            images.push(URL.createObjectURL(blob));
          }
        }

        if (paragraphs.length > 0 || images.length > 0) {
          parsed.push({ title, paragraphs, images });
        }
      }

      setChapters(parsed.length ? parsed : [{ title: book.title, paragraphs: ["Conteúdo sem texto extraível."], images: [] }]);
      setChapterIndex(Math.min(book.lastChapterIndex || 0, Math.max(0, parsed.length - 1)));
      setPageInChapter(0);
    } catch (err) {
      console.error(err);
      toast.error("Não foi possível abrir este arquivo.");
    } finally {
      setLoadingBook(false);
    }
  };

  const runPublicDomainCheck = async (queryText: string, fileName: string) => {
    setLicenseCheckLoading(true);
    try {
      const res = await fetch("/api/calendario/check-public-domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: queryText, fileName }),
      });
      if (res.ok) {
        const data = await res.json();
        setLicenseCheckResult(data);
        if (data.status === "protected_recent") {
          setLicenseType("autorizado");
        }
      }
    } catch {
      setLicenseCheckResult({ status: "unknown", message: "Não foi possível consultar o Google Livros agora." });
    } finally {
      setLicenseCheckLoading(false);
    }
  };

  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>, customTitle?: string) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "epub" && ext !== "pdf" && ext !== "txt") {
      toast.error("Envie arquivos .epub, .pdf ou .txt");
      return;
    }
    const cleanDefault = customTitle || file.name.replace(/\.(epub|pdf|txt)$/i, "").replace(/[-_]+/g, " ");
    setLicenseType("dominio-publico");
    setLicenseConfirmed(false);
    setLicenseCheckResult(null);
    setManualCheckQuery(cleanDefault);
    setPendingUpload({ file, customTitle });
    await runPublicDomainCheck(cleanDefault, file.name);
  };

  const processConfirmedUpload = async () => {
    if (!pendingUpload || !licenseConfirmed) return;
    const { file, customTitle } = pendingUpload;
    setPendingUpload(null);
    const ext = file.name.split(".").pop()?.toLowerCase() as "epub" | "pdf" | "txt";
    const title = customTitle || file.name.replace(/\.(epub|pdf|txt)$/i, "").replace(/[-_]+/g, " ");
    const id = `book_${Date.now()}`;

    if (ext === "pdf") {
      setConvertingPdf(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("title", title);
        const res = await fetch("/api/calendario/pdf-to-epub", { method: "POST", body: formData });
        if (res.ok) {
          const converted = await res.json();
          if (!converted.scanned && converted.epubBase64) {
            const binaryStr = atob(converted.epubBase64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
            const epubBuffer = bytes.buffer;
            await saveLocalBookFile({
              id,
              title,
              fileName: file.name.replace(/\.pdf$/i, ".epub"),
              fileType: "epub",
              size: epubBuffer.byteLength,
              data: epubBuffer,
              addedAt: new Date().toISOString(),
            });
            setLinkingTitle(null);
            await refreshLibrary();
            await openBook(id);
            toast.success(`"${title}" convertido para EPUB e pronto para leitura!`);
            return;
          }
          if (converted.scanned) {
            toast.info("PDF escaneado sem texto selecionável — abrindo no modo PDF original.");
          }
        }
      } catch {
        // fallback para salvar como PDF
      } finally {
        setConvertingPdf(false);
      }
    }

    const data = await file.arrayBuffer();
    await saveLocalBookFile({
      id,
      title,
      fileName: file.name,
      fileType: ext,
      size: file.size,
      data,
      addedAt: new Date().toISOString(),
    });
    setLinkingTitle(null);
    await refreshLibrary();
    await openBook(id);
    toast.success(`"${title}" pronto para leitura!`);
  };

  const currentChapter = chapters[chapterIndex];

  // Divide os parágrafos do capítulo atual em páginas estilo Kindle (~6 parágrafos ou imagens por página)
  const chapterPages = useMemo(() => {
    if (!currentChapter) return [];
    const maxCharsPerPage = Math.max(900, Math.round(1900 * (18 / fontSize)));
    const pages: Array<{ paragraphs: string[]; images: string[] }> = [];
    let currentParas: string[] = [];
    let currentChars = 0;

    if (currentChapter.images.length > 0 && currentChapter.paragraphs.length === 0) {
      return currentChapter.images.map((img) => ({ paragraphs: [], images: [img] }));
    }

    currentChapter.paragraphs.forEach((p, idx) => {
      if (currentParas.length > 0 && currentChars + p.length > maxCharsPerPage) {
        pages.push({
          paragraphs: currentParas,
          images: pages.length === 0 ? currentChapter.images : [],
        });
        currentParas = [];
        currentChars = 0;
      }
      currentParas.push(p);
      currentChars += p.length;
      if (idx === currentChapter.paragraphs.length - 1 && currentParas.length > 0) {
        pages.push({
          paragraphs: currentParas,
          images: pages.length === 0 ? currentChapter.images : [],
        });
      }
    });

    return pages.length ? pages : [{ paragraphs: [], images: currentChapter.images }];
  }, [currentChapter, fontSize]);

  const safePageInChapter = Math.min(pageInChapter, Math.max(0, chapterPages.length - 1));
  const activePageContent = chapterPages[safePageInChapter];

  // Estima páginas globais e minutos restantes estilo Kindle
  const { totalBookPages, globalPageNumber, currentPercent, minutesLeft } = useMemo(() => {
    if (!chapters.length) {
      return {
        totalBookPages: 1,
        globalPageNumber: 1,
        currentPercent: activeBook?.lastPercent || 0,
        minutesLeft: 0,
      };
    }
    const avgChars = Math.max(900, Math.round(1900 * (18 / fontSize)));
    const pageCounts = chapters.map((ch) => {
      const totalChars = ch.paragraphs.reduce((sum, p) => sum + p.length, 0);
      return Math.max(1, Math.ceil(totalChars / avgChars));
    });
    const pagesBeforeChapter = pageCounts.slice(0, chapterIndex).reduce((a, b) => a + b, 0);
    const totalPages = Math.max(1, pageCounts.reduce((a, b) => a + b, 0));
    const currentGlobal = Math.min(totalPages, pagesBeforeChapter + safePageInChapter + 1);
    const pct = Math.min(100, Math.max(1, Math.round((currentGlobal / totalPages) * 100)));
    const remainingPages = Math.max(0, totalPages - currentGlobal);
    return {
      totalBookPages: totalPages,
      globalPageNumber: currentGlobal,
      currentPercent: pct,
      minutesLeft: Math.max(1, Math.round(remainingPages * 1.2)),
    };
  }, [chapters, chapterIndex, safePageInChapter, fontSize, activeBook?.lastPercent]);

  const persistProgress = async (nextChapterIdx: number, pct: number, pageNum: number, totalPagesNum: number) => {
    if (!activeBook) return;
    await updateLocalBookPosition(activeBook.id, {
      lastChapterIndex: nextChapterIdx,
      lastPage: pageNum,
      lastPercent: pct,
    });
    fetch("/api/calendario/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookName: activeBook.title,
        mode: "percent",
        percent: pct,
        currentPage: pageNum,
        totalPages: totalPagesNum,
        chapter: nextChapterIdx + 1,
        totalChapters: chapters.length,
      }),
    }).catch(() => {});
  };

  const goToChapter = async (nextIdx: number, startAtEnd: boolean = false) => {
    if (!activeBook || nextIdx < 0 || nextIdx >= chapters.length) return;
    setChapterIndex(nextIdx);
    setPageInChapter(startAtEnd ? 999 : 0);
    readerBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    const pct = Math.round(((nextIdx + 1) / chapters.length) * 100);
    await persistProgress(nextIdx, pct, globalPageNumber, totalBookPages);
  };

  const turnPage = async (delta: -1 | 1) => {
    if (!activeBook || !chapters.length) return;
    const nextPage = safePageInChapter + delta;
    if (nextPage >= 0 && nextPage < chapterPages.length) {
      setPageInChapter(nextPage);
      readerBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      await persistProgress(chapterIndex, currentPercent, globalPageNumber + delta, totalBookPages);
      return;
    }
    if (delta > 0 && chapterIndex < chapters.length - 1) {
      await goToChapter(chapterIndex + 1, false);
    } else if (delta < 0 && chapterIndex > 0) {
      await goToChapter(chapterIndex - 1, true);
    }
  };

  // Suporte a setas do teclado estilo Kindle
  useEffect(() => {
    if (!activeBook || pdfUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") turnPage(1);
      if (e.key === "ArrowLeft") turnPage(-1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleTextSelection = () => {
    const sel = window.getSelection()?.toString().trim() || "";
    if (sel.length >= 2) {
      setSelectedText(sel);
      setTranslatedText("");
    }
  };

  const handleTranslateSelection = async () => {
    if (!selectedText) return;
    setIsTranslating(true);
    try {
      const res = await fetch("/api/calendario/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: selectedText, from: "en", to: "pt" }),
      });
      const data = await res.json();
      setTranslatedText(data.translatedText || selectedText);
    } catch {
      toast.error("Erro ao traduzir trecho");
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSaveHighlight = async (color: string = "aqua") => {
    if (!activeBook || !selectedText) return;
    try {
      const res = await fetch("/api/calendario/highlights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookName: activeBook.title,
          quoteText: selectedText,
          noteText: noteInput || null,
          translatedText: translatedText || null,
          pageNumber: chapterIndex + 1,
          percent: currentPercent,
          color,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Destaque salvo!");
      setSelectedText("");
      setNoteInput("");
      setTranslatedText("");
      await loadHighlights(activeBook.title);
    } catch {
      toast.error("Não foi possível salvar o destaque");
    }
  };

  const handleDeleteHighlight = async (id: number) => {
    if (!activeBook) return;
    await fetch(`/api/calendario/highlights?id=${id}`, { method: "DELETE" });
    await loadHighlights(activeBook.title);
  };

  const handleHqImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!hqMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x, y });
    setHqZoom((prev) => (prev > 1 ? 1 : 2));
  };

  const paper = PAPER_STYLES[paperTheme];
  const fontFamily =
    readerFont === "serif"
      ? "Georgia, 'Times New Roman', serif"
      : readerFont === "mono"
        ? "ui-monospace, monospace"
        : "var(--font-dm-sans), sans-serif";

  return (
    <div
      className="fixed inset-0 z-150 flex flex-col transition-colors duration-300 select-text"
      style={{
        backgroundColor: paper.bg,
        color: paper.text,
        backgroundImage: paper.texture,
        filter: `brightness(${brightness}%)`,
      }}
    >
      {/* Topbar estilo Kindle (oculta no modo foco) */}
      {!focusMode && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-3 backdrop-blur-md bg-white/80 text-[#122D34]">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeBook ? (
              <button
                type="button"
                onClick={() => {
                  setActiveBook(null);
                  setChapters([]);
                  if (pdfUrl) {
                    URL.revokeObjectURL(pdfUrl);
                    setPdfUrl(null);
                  }
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2FAF9] text-[#2E6F73] hover:bg-[#D5EFED]"
                title="Voltar às minhas leituras"
                aria-label="Voltar às minhas leituras"
              >
                <ArrowLeft size={18} />
              </button>
            ) : (
              <Link
                href="/calendario"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2FAF9] text-[#2E6F73] hover:bg-[#D5EFED]"
                title="Voltar ao Caderno"
                aria-label="Voltar ao Caderno"
              >
                <ArrowLeft size={18} />
              </Link>
            )}
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#C88196] truncate">
                {activeBook ? activeBook.title : "Leitor do Clube"}
              </p>
              <p className="text-[11px] font-bold text-[#2E6F73] truncate">
                {activeBook
                  ? chapters.length > 0
                    ? `${currentChapter?.title || `Capítulo ${chapterIndex + 1}`} · ${currentPercent}%`
                    : `${activeBook.fileType.toUpperCase()}`
                  : `${readingBooks.length} em leitura · ${library.length} arquivo(s)`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeBook && chapters.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowToc((v) => !v);
                  setShowHighlightsDrawer(false);
                }}
                className={`flex h-9 items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
                  showToc ? "bg-[#2E6F73] text-white" : "bg-[#F2FAF9] text-[#2E6F73] hover:bg-[#D5EFED]"
                }`}
                title="Sumário de capítulos"
              >
                <List size={14} />
                <span className="hidden sm:inline">Sumário</span>
              </button>
            )}

            <label className="cursor-pointer flex h-9 items-center gap-1.5 rounded-full bg-[#F2FAF9] px-3 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]">
              <Upload size={14} />
              <span className="hidden sm:inline">Abrir arquivo</span>
              <input type="file" accept=".epub,.pdf,.txt" className="hidden" onChange={(e) => handleQuickUpload(e)} />
            </label>

            {activeBook && (
              <>
                {activeBook.fileType === "epub" && (
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([activeBook.data], { type: "application/epub+zip" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = activeBook.fileName.endsWith(".epub") ? activeBook.fileName : `${activeBook.title}.epub`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="flex h-9 items-center gap-1 rounded-full bg-[#F2FAF9] px-3 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
                    title="Baixar livro em formato EPUB"
                  >
                    <Download size={14} />
                    <span className="hidden sm:inline">EPUB</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHqMode((v) => !v);
                    setHqZoom(1);
                  }}
                  className={`flex h-9 items-center gap-1 rounded-full px-3 text-xs font-bold transition ${
                    hqMode ? "bg-[#C88196] text-white" : "bg-[#F2FAF9] text-[#2E6F73]"
                  }`}
                  title="Modo HQs e Mangás (ampliar balões)"
                >
                  <ZoomIn size={14} />
                  <span className="hidden sm:inline">HQ</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowHighlightsDrawer((v) => !v);
                    setShowToc(false);
                  }}
                  className="flex h-9 items-center gap-1 rounded-full bg-[#F2FAF9] px-3 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
                  title="Destaques e Notas"
                >
                  <Bookmark size={14} />
                  <span>{highlights.length}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2E6F73] text-white"
              title="Aparência do leitor"
            >
              <SlidersHorizontal size={16} />
            </button>
          </div>
        </header>
      )}

      {/* Input oculto para vincular arquivo a um livro da estante */}
      <input
        ref={linkFileInputRef}
        type="file"
        accept=".epub,.pdf,.txt"
        className="hidden"
        onChange={(e) => handleQuickUpload(e, linkingTitle || undefined)}
      />

      {/* Painel de Personalização Visual */}
      {showSettings && !focusMode && (
        <div className="border-b border-black/10 bg-white/95 p-4 text-[#122D34] shadow-md">
          <div className="mx-auto max-w-4xl grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="mb-1.5 font-bold uppercase tracking-wider text-[#2E6F73]">Textura / Papel</p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(PAPER_STYLES) as PaperTheme[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPaperTheme(key)}
                    className={`rounded-full px-3 py-1 font-bold border ${
                      paperTheme === key ? "border-[#2E6F73] bg-[#D5EFED]" : "border-black/10 bg-white"
                    }`}
                  >
                    {PAPER_STYLES[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-bold uppercase tracking-wider text-[#2E6F73]">Fonte</p>
              <div className="flex gap-1.5">
                {[
                  { id: "serif", label: "Serif" },
                  { id: "sans", label: "Sans" },
                  { id: "mono", label: "Mono" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReaderFont(f.id as ReaderFont)}
                    className={`rounded-full px-3 py-1 font-bold border ${
                      readerFont === f.id ? "border-[#2E6F73] bg-[#D5EFED]" : "border-black/10 bg-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-bold uppercase tracking-wider text-[#2E6F73]">Tamanho ({fontSize}px)</p>
              <input
                type="range"
                min={14}
                max={28}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div>
              <p className="mb-1.5 font-bold uppercase tracking-wider text-[#2E6F73] flex items-center gap-1">
                <Sun size={12} /> Iluminação ({brightness}%)
              </p>
              <input
                type="range"
                min={55}
                max={115}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* Área de leitura */}
      <div className="relative flex-1 overflow-hidden flex">
        {/* Gaveta de Sumário (TOC) estilo Kindle */}
        {showToc && activeBook && chapters.length > 0 && (
          <aside className="w-72 border-r border-black/10 bg-white/95 p-4 text-[#122D34] overflow-y-auto space-y-2 z-20">
            <div className="flex items-center justify-between pb-2 border-b border-black/10">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#2E6F73]">Sumário ({chapters.length})</h3>
              <button type="button" onClick={() => setShowToc(false)} className="p-1 rounded-full hover:bg-[#F2FAF9]">
                <X size={15} />
              </button>
            </div>
            <div className="space-y-1">
              {chapters.map((ch, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    goToChapter(idx, false);
                    setShowToc(false);
                  }}
                  className={`w-full text-left rounded-xl px-3 py-2 text-xs font-bold transition ${
                    idx === chapterIndex
                      ? "bg-[#2E6F73] text-white"
                      : "text-[#122D34]/80 hover:bg-[#D5EFED]/60"
                  }`}
                >
                  <span className="opacity-60 mr-1.5">{idx + 1}.</span>
                  {ch.title}
                </button>
              ))}
            </div>
          </aside>
        )}

        <div
          ref={readerBodyRef}
          onMouseUp={handleTextSelection}
          onTouchStart={(e) => {
            const t = e.touches?.[0];
            if (!t) return;
            touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
          }}
          onTouchEnd={(e) => {
            handleTextSelection();
            if (!activeBook || pdfUrl || hqMode || !touchStartRef.current) return;
            const sel = window.getSelection()?.toString().trim() || "";
            if (sel.length >= 2) return;
            const t = e.changedTouches?.[0];
            if (!t) return;
            const dx = t.clientX - touchStartRef.current.x;
            const dy = t.clientY - touchStartRef.current.y;
            const elapsed = Date.now() - touchStartRef.current.time;
            touchStartRef.current = null;

            // Deslize horizontal estilo Kindle
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              lastTouchTurnRef.current = Date.now();
              turnPage(dx < 0 ? 1 : -1);
              return;
            }
            // Toque rápido na tela: 30% esquerda volta, 70% direita avança
            if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && elapsed < 320) {
              const target = e.target as HTMLElement | null;
              if (target?.closest("button, a, input, select, label")) return;
              const rect = readerBodyRef.current?.getBoundingClientRect();
              const width = rect?.width || window.innerWidth || 1;
              const relX = t.clientX - (rect?.left ?? 0);
              lastTouchTurnRef.current = Date.now();
              if (relX < width * 0.3) turnPage(-1);
              else turnPage(1);
            }
          }}
          onClick={(e) => {
            if (!activeBook || pdfUrl || hqMode || !activePageContent) return;
            if (Date.now() - lastTouchTurnRef.current < 450) return;
            const target = e.target as HTMLElement | null;
            if (target?.closest("button, a, input, select, label")) return;
            const sel = window.getSelection()?.toString().trim() || "";
            if (sel.length >= 2) return;
            const rect = readerBodyRef.current?.getBoundingClientRect();
            const width = rect?.width || window.innerWidth || 1;
            const relX = e.clientX - (rect?.left ?? 0);
            if (relX < width * 0.3) turnPage(-1);
            else turnPage(1);
          }}
          className={`relative flex-1 overflow-y-auto px-4 py-6 sm:px-8 ${
            activeBook && !pdfUrl && !hqMode ? "cursor-pointer" : ""
          }`}
        >
          {loadingBook || convertingPdf ? (
            <div className="flex h-full flex-col items-center justify-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#2E6F73]" />
              {convertingPdf && (
                <p className="text-xs font-bold text-[#2E6F73]">Convertendo PDF para EPUB estilo livro...</p>
              )}
            </div>
          ) : !activeBook ? (
            <div className="mx-auto max-w-4xl space-y-8 py-4">
              {/* Seção: Lendo agora (da Estante) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                      Sincronizado com seu Caderno
                    </p>
                    <h2 className="text-2xl font-extrabold text-[#C88196]">Livros que estou lendo</h2>
                  </div>
                  <Link
                    href="/calendario/planejados"
                    className="rounded-full border border-[#2E6F73]/20 bg-white/80 px-4 py-2 text-xs font-bold text-[#2E6F73] hover:bg-[#D5EFED]/60"
                  >
                    Ver estante
                  </Link>
                </div>

                {loadingReadingBooks ? (
                  <div className="flex items-center gap-2 py-6 text-xs font-bold text-[#2E6F73]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Carregando suas leituras...
                  </div>
                ) : readingBooks.length === 0 ? (
                  <div className="rounded-3xl border border-[#2E6F73]/15 bg-white/85 p-6 text-center space-y-2">
                    <BookOpen className="mx-auto h-8 w-8 text-[#2E6F73]/60" />
                    <p className="text-sm font-bold text-[#122D34]">Nenhum livro marcado como "Lendo agora".</p>
                    <p className="text-xs text-[#122D34]/65">
                      Inicie um livro no Caderno ou abra um arquivo EPUB, PDF ou TXT acima.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {readingBooks.map((book) => {
                      const pct = Math.min(100, Math.max(0, Number(book.progress_percent || 0)));
                      const curPage = Number(book.current_page || 0);
                      const totPages = Number(book.total_pages || 0);
                      const matchedLocal = library.find(
                        (f) => f.title.toLowerCase().trim() === String(book.book_name || "").toLowerCase().trim()
                      );

                      return (
                        <div
                          key={book.id || book.book_name}
                          className="rounded-3xl border border-[#2E6F73]/15 bg-white/90 p-4 shadow-sm flex gap-4"
                        >
                          <img
                            src={
                              book.cover_url ||
                              "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=300&auto=format&fit=crop"
                            }
                            alt={book.book_name}
                            className="h-32 w-22 rounded-xl object-cover shadow border border-black/10 shrink-0"
                          />
                          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <h3 className="font-extrabold text-base text-[#122D34] leading-snug line-clamp-2">
                                {book.book_name}
                              </h3>
                              <p className="text-xs text-[#122D34]/65 truncate">
                                {book.author_name || book.author || "Autor não informado"}
                              </p>
                            </div>

                            {/* Barra estilo Kindle */}
                            <div className="space-y-1">
                              <div className="h-2 rounded-full bg-[#D5EFED] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#2E6F73] transition-all"
                                  style={{ width: `${Math.max(3, pct)}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-bold text-[#2E6F73]">
                                <span>{pct}% lido</span>
                                <span>
                                  {totPages > 0 ? `Pág. ${curPage} de ${totPages}` : curPage > 0 ? `Pág. ${curPage}` : "Iniciado"}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setProgressBook(book)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#2E6F73] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#23575b]"
                              >
                                <TrendingUp size={12} /> Atualizar progresso
                              </button>

                              {matchedLocal ? (
                                <button
                                  type="button"
                                  onClick={() => openBook(matchedLocal.id)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#C88196] px-3.5 py-1.5 text-[11px] font-bold text-white hover:opacity-95"
                                >
                                  <BookOpen size={12} /> Continuar lendo
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLinkingTitle(book.book_name);
                                    linkFileInputRef.current?.click();
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#2E6F73]/25 bg-[#F2FAF9] px-3 py-1.5 text-[11px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]"
                                >
                                  <Upload size={12} /> Vincular arquivo
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Seção: Arquivos salvos no aparelho */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#2E6F73]">
                    Arquivos abertos no aparelho ({library.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPublicDomainModal(true)}
                      className="rounded-full border border-[#2E6F73]/25 bg-white px-3 py-1 text-[11px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]/60"
                    >
                      Ver escritores em domínio público
                    </button>
                    <span className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-3 py-1 text-[11px] font-bold text-[#2E6F73]">
                      Somente domínio público ou obras licenciadas · Sem pirataria
                    </span>
                  </div>
                </div>
                {library.length === 0 ? (
                  <p className="text-xs text-[#122D34]/65">
                    Nenhum arquivo enviado ainda. Clique em <strong>Abrir arquivo</strong> no topo para ler EPUB, PDF ou TXT.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {library.map((b) => (
                      <div
                        key={b.id}
                        className="relative rounded-2xl border border-[#2E6F73]/20 bg-white/85 p-4 hover:bg-[#D5EFED]/60 transition space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[#D5EFED] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#2E6F73]">
                            {b.fileType}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-[#2E6F73]">{b.lastPercent ?? 0}%</span>
                            <button
                              type="button"
                              aria-label={`Excluir arquivo ${b.title}`}
                              title="Excluir arquivo do leitor"
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (!window.confirm(`Remover "${b.title}" do leitor?`)) return;
                                await deleteLocalBookFile(b.id);
                                await refreshLibrary();
                                toast.success("Arquivo removido do leitor");
                              }}
                              className="rounded-full p-1 text-rose-500 hover:bg-rose-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBook(b.id)}
                          className="w-full text-left space-y-2"
                        >
                          <p className="font-extrabold text-sm text-[#122D34] line-clamp-2">{b.title}</p>
                          <div className="h-1.5 rounded-full bg-[#D5EFED] overflow-hidden">
                            <div className="h-full rounded-full bg-[#2E6F73]" style={{ width: `${Math.max(4, b.lastPercent ?? 0)}%` }} />
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : pdfUrl ? (
            <iframe src={pdfUrl} title={activeBook.title} className="h-full min-h-[78vh] w-full rounded-2xl border border-black/10 bg-white" />
          ) : activePageContent ? (
            <div className="relative mx-auto max-w-2xl min-h-[72vh] flex flex-col justify-between">
              {/* Zonas invisíveis de clique estilo Kindle para virar página / alternar modo foco */}
              {!hqMode && (
                <>
                  <button
                    type="button"
                    aria-label="Página anterior"
                    onClick={() => turnPage(-1)}
                    className="fixed left-0 top-16 bottom-16 w-12 sm:w-20 z-10 cursor-w-resize opacity-0 hover:opacity-100 flex items-center justify-start pl-2 text-[#2E6F73]/50"
                  >
                    <ChevronLeft size={28} />
                  </button>
                  <button
                    type="button"
                    aria-label="Próxima página"
                    onClick={() => turnPage(1)}
                    className="fixed right-0 top-16 bottom-16 w-12 sm:w-20 z-10 cursor-e-resize opacity-0 hover:opacity-100 flex items-center justify-end pr-2 text-[#2E6F73]/50"
                  >
                    <ChevronRight size={28} />
                  </button>
                </>
              )}

              <article
                onDoubleClick={() => setFocusMode((v) => !v)}
                className="space-y-5 leading-relaxed px-2 sm:px-6"
                style={{ fontFamily, fontSize: `${fontSize}px` }}
              >
                {safePageInChapter === 0 && (
                  <h2 className="text-2xl font-extrabold text-[#C88196]">{currentChapter.title}</h2>
                )}

                {activePageContent.images.map((src, i) => (
                  <div key={i} className="overflow-hidden rounded-2xl border border-black/10 bg-black/5">
                    <img
                      src={src}
                      alt={`Página ilustrada ${i + 1}`}
                      onClick={handleHqImageClick}
                      className={`w-full transition-transform duration-300 ${hqMode ? "cursor-zoom-in" : ""}`}
                      style={{
                        transform: `scale(${hqMode ? hqZoom : 1})`,
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      }}
                    />
                  </div>
                ))}

                {activePageContent.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </article>

              {focusMode && (
                <button
                  type="button"
                  onClick={() => setFocusMode(false)}
                  className="fixed top-3 right-3 z-30 rounded-full bg-black/40 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm"
                >
                  Mostrar controles
                </button>
              )}
            </div>
          ) : null}
        </div>

        {/* Drawer de Destaques */}
        {showHighlightsDrawer && (
          <aside className="w-80 border-l border-black/10 bg-white/95 p-4 text-[#122D34] overflow-y-auto space-y-3 z-20">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#C88196]">
              Destaques & Notas ({highlights.length})
            </h3>
            {highlights.length === 0 ? (
              <p className="text-xs opacity-65">Selecione qualquer texto no livro para grifar, anotar ou traduzir.</p>
            ) : (
              highlights.map((h) => (
                <div key={h.id} className="rounded-2xl border border-[#2E6F73]/15 bg-[#F2FAF9] p-3 text-xs space-y-1.5">
                  <p className="italic">“{h.quote_text}”</p>
                  {h.translated_text && (
                    <p className="text-[#2E6F73] font-medium">Tradução: {h.translated_text}</p>
                  )}
                  {h.note_text && <p className="font-bold">Nota: {h.note_text}</p>}
                  <div className="flex items-center justify-between pt-1 text-[10px] opacity-65">
                    <span>
                      Cap. {h.page_number ?? 1} · {h.percent ?? 0}%
                    </span>
                    <button type="button" onClick={() => handleDeleteHighlight(h.id)} className="text-rose-600">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </aside>
        )}
      </div>

      {/* Barra flutuante de Seleção / Tradução / Grifar */}
      {selectedText && (
        <div className="fixed bottom-20 left-1/2 z-200 w-[92%] max-w-lg -translate-x-1/2 rounded-3xl border border-[#2E6F73]/25 bg-white p-4 text-[#122D34] shadow-2xl space-y-3">
          <p className="text-xs italic line-clamp-2 opacity-75">“{selectedText}”</p>
          {translatedText && (
            <div className="rounded-xl bg-[#D5EFED]/60 p-2.5 text-xs font-medium text-[#122D34]">
              <strong>Tradução:</strong> {translatedText}
            </div>
          )}
          <input
            type="text"
            placeholder="Adicionar anotação opcional..."
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            className="w-full rounded-xl border border-[#2E6F73]/20 px-3 py-1.5 text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSaveHighlight("aqua")}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6F73] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <Highlighter size={13} /> Grifar
              </button>
              <button
                type="button"
                onClick={handleTranslateSelection}
                disabled={isTranslating}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C88196] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                {isTranslating ? <Loader2 size={13} className="animate-spin" /> : <Languages size={13} />}
                Traduzir
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedText("");
                setTranslatedText("");
              }}
              className="text-xs font-bold opacity-60 hover:opacity-100"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Rodapé estilo Kindle com progresso em páginas, tempo restante e slider */}
      {activeBook && chapters.length > 0 && !focusMode && (
        <footer className="border-t border-black/10 bg-white/85 px-4 py-2.5 text-xs text-[#122D34] space-y-1.5">
          <div className="mx-auto max-w-2xl flex items-center gap-3">
            <button
              type="button"
              disabled={chapterIndex === 0 && safePageInChapter === 0}
              onClick={() => turnPage(-1)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold hover:bg-[#D5EFED] disabled:opacity-30"
            >
              <ChevronLeft size={16} /> Anterior
            </button>

            <input
              type="range"
              aria-label="Posição no livro"
              min={0}
              max={Math.max(0, chapters.length - 1)}
              value={chapterIndex}
              onChange={(e) => goToChapter(Number(e.target.value), false)}
              className="flex-1 accent-[#2E6F73]"
            />

            <button
              type="button"
              disabled={chapterIndex >= chapters.length - 1 && safePageInChapter >= chapterPages.length - 1}
              onClick={() => turnPage(1)}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold hover:bg-[#D5EFED] disabled:opacity-30"
            >
              Próximo <ChevronRight size={16} />
            </button>
          </div>

          <div className="mx-auto max-w-2xl flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#2E6F73]">
            <span>
              Pág. {globalPageNumber} de {totalBookPages}
            </span>
            {hqMode ? (
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setHqZoom((z) => Math.max(1, z - 0.5))} className="rounded-full p-1 hover:bg-[#D5EFED]">
                  <ZoomOut size={14} />
                </button>
                <span>Zoom {hqZoom}x</span>
                <button type="button" onClick={() => setHqZoom((z) => Math.min(3, z + 0.5))} className="rounded-full p-1 hover:bg-[#D5EFED]">
                  <ZoomIn size={14} />
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 opacity-85">
                <Clock size={12} /> ~{minutesLeft} min restantes no livro
              </span>
            )}
            <button
              type="button"
              onClick={() => setFocusMode(true)}
              className="hover:underline"
              title="Ocultar barras para leitura limpa (duplo clique no texto também ativa)"
            >
              {currentPercent}% · Modo foco
            </button>
          </div>
        </footer>
      )}

      <ProgressModal
        open={Boolean(progressBook)}
        onClose={() => setProgressBook(null)}
        book={progressBook}
        onSaved={loadReadingNow}
      />

      {/* Modal de confirmação de licença / domínio público */}
      {pendingUpload && (
        <div className="fixed inset-0 z-250 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-[#2E6F73]/20 bg-white p-6 text-[#122D34] shadow-2xl space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#C88196]">
                Acervo legal · Sem pirataria
              </p>
              <h3 className="text-lg font-extrabold text-[#122D34]">Confirmação de licença do livro</h3>
              <p className="text-xs text-[#122D34]/75">
                No Clube das Leitoras só é permitido enviar livros de <strong>domínio público</strong>, com{" "}
                <strong>licença aberta (Creative Commons)</strong> ou <strong>obra própria/autorizada</strong>. Não é
                permitido subir livros piratas.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F2FAF9] p-3 text-xs space-y-2">
              <p className="font-bold text-[#2E6F73] truncate">{pendingUpload.file.name}</p>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={manualCheckQuery}
                  onChange={(e) => setManualCheckQuery(e.target.value)}
                  placeholder="Digite o título ou autor para verificar..."
                  className="flex-1 rounded-xl border border-[#2E6F73]/20 bg-white px-2.5 py-1.5 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => runPublicDomainCheck(manualCheckQuery, pendingUpload.file.name)}
                  disabled={licenseCheckLoading}
                  className="rounded-xl bg-[#2E6F73] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#23575b] disabled:opacity-50"
                >
                  Verificar
                </button>
              </div>
              {licenseCheckLoading ? (
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#2E6F73]">
                  <Loader2 size={12} className="animate-spin" /> Consultando data e domínio público no Google Livros...
                </p>
              ) : licenseCheckResult ? (
                <div
                  className={`mt-1 rounded-xl px-2.5 py-2 text-[11px] font-bold ${
                    licenseCheckResult.status === "verified_public_domain"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : licenseCheckResult.status === "protected_recent"
                        ? "bg-rose-50 text-rose-800 border border-rose-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  <p>{licenseCheckResult.message}</p>
                  {licenseCheckResult.matchedTitle && (
                    <p className="mt-0.5 font-normal opacity-80">
                      Referência: {licenseCheckResult.matchedTitle}
                      {licenseCheckResult.matchedAuthors?.length ? ` · ${licenseCheckResult.matchedAuthors.join(", ")}` : ""}
                      {licenseCheckResult.publishedYear ? ` · ${licenseCheckResult.publishedYear}` : ""}
                    </p>
                  )}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => setShowPublicDomainModal(true)}
                className="text-[11px] font-bold text-[#2E6F73] underline"
              >
                Consultar lista de escritores em domínio público
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <label className="font-bold text-[#2E6F73] block">Tipo de licença do arquivo:</label>
              <select
                value={licenseType}
                onChange={(e) => setLicenseType(e.target.value as any)}
                className="w-full rounded-2xl border border-[#2E6F73]/20 bg-white px-3 py-2 text-xs font-bold text-[#122D34]"
              >
                <option value="dominio-publico" disabled={licenseCheckResult?.status === "protected_recent"}>
                  Domínio público {licenseCheckResult?.status === "protected_recent" ? "(bloqueado: obra recente)" : "(ex.: Machado de Assis, clássicos)"}
                </option>
                <option value="creative-commons">Licença aberta (Creative Commons)</option>
                <option value="autorizado">Obra própria ou com autorização de uso</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl border border-[#2E6F73]/15 p-3 text-xs cursor-pointer hover:bg-[#F2FAF9]">
              <input
                type="checkbox"
                checked={licenseConfirmed}
                onChange={(e) => setLicenseConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#2E6F73]"
              />
              <span>
                Declaro que este arquivo é de <strong>domínio público</strong>, licença aberta ou de uso pessoal
                autorizado (não é cópia pirata).
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPendingUpload(null);
                  setLinkingTitle(null);
                }}
                className="rounded-full border border-[#2E6F73]/20 px-4 py-2 text-xs font-bold text-[#122D34] hover:bg-[#F2FAF9]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  !licenseConfirmed ||
                  licenseCheckLoading ||
                  (licenseCheckResult?.status === "protected_recent" && licenseType === "dominio-publico")
                }
                onClick={processConfirmedUpload}
                className="rounded-full bg-[#2E6F73] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#23575b] disabled:opacity-40"
              >
                Confirmar e abrir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal com Lista de Escritores em Domínio Público */}
      {showPublicDomainModal && (
        <div className="fixed inset-0 z-260 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl border border-[#2E6F73]/20 bg-white p-6 text-[#122D34] shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                  Lei 9.610/98 · Brasil (morte do autor + 70 anos)
                </p>
                <h3 className="text-lg font-extrabold text-[#C88196]">Lista de escritores em domínio público</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPublicDomainModal(false)}
                className="rounded-full p-1.5 hover:bg-[#F2FAF9]"
              >
                <X size={18} />
              </button>
            </div>

            <input
              type="text"
              value={authorSearch}
              onChange={(e) => setAuthorSearch(e.target.value)}
              placeholder="Buscar escritor ou obra (ex.: Machado, Jane Austen, Agatha...)"
              className="w-full rounded-2xl border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-2 text-xs outline-none focus:border-[#2E6F73]"
            />

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">
                  Liberados em Domínio Público ({PUBLIC_DOMAIN_AUTHORS.length})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PUBLIC_DOMAIN_AUTHORS.filter((a) => {
                    const q = authorSearch.toLowerCase().trim();
                    if (!q) return true;
                    return (
                      a.name.toLowerCase().includes(q) ||
                      (a.notableWorks || "").toLowerCase().includes(q) ||
                      a.country.toLowerCase().includes(q)
                    );
                  }).map((a) => (
                    <div key={a.name} className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#122D34]">{a.name}</span>
                        <span className="text-[10px] font-bold text-emerald-700">
                          {a.deathYear > 0 ? `† ${a.deathYear}` : "Antiguidade"}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#122D34]/70 mt-0.5">{a.notableWorks}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-extrabold text-rose-700 uppercase tracking-wider">
                  Ainda protegidos no Brasil (não são domínio público)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PROTECTED_AUTHORS.filter((a) => {
                    const q = authorSearch.toLowerCase().trim();
                    if (!q) return true;
                    return a.name.toLowerCase().includes(q) || (a.aliases || []).some((al) => al.includes(q));
                  }).map((a) => (
                    <div key={a.name} className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-rose-900">{a.name}</span>
                        <span className="text-[10px] font-bold text-rose-700">
                          {a.deathYear > 0 ? `DP em ${a.publicDomainYearBR}` : "Protegido"}
                        </span>
                      </div>
                      <p className="text-[11px] text-rose-800/80 mt-0.5">
                        {a.deathYear > 0
                          ? `Falecido(a) em ${a.deathYear} — protegido no Brasil até ${a.publicDomainYearBR}.`
                          : "Autor(a) vivo(a) ou obra recente protegida por direitos autorais."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LeitorPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#F2FAF9]"><Loader2 className="animate-spin text-[#2E6F73]" /></div>}>
      <LeitorContent />
    </Suspense>
  );
}
