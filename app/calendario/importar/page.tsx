"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  FileUp,
  History,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { CalendarioAppBar } from "@/components/calendario/CalendarioAppBar";
import { CadernoPageHeader } from "@/components/calendario/CadernoPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  parseKindleClippings,
  parseSkoobOrGenericCsv,
  type ParsedImportItem,
} from "@/lib/calendario-import-parsers";
import {
  deleteLocalBookFile,
  listLocalBookFiles,
  saveLocalBookFile,
  type LocalBookFile,
} from "@/lib/calendario-local-files";
import { invalidateReadingDataCache } from "@/lib/calendario-api-client";

interface BatchItem {
  id: string;
  source: string;
  file_name: string;
  imported_count: number;
  created_at: string;
}

export default function ImportarCalendarioPage() {
  const [activeTab, setActiveTab] = useState<"csv" | "skoob-link" | "kindle" | "arquivos">("csv");
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update" | "duplicate">("skip");
  const [missingDateMode, setMissingDateMode] = useState<"none" | "previous-year" | "current-month">("none");
  const [previewItems, setPreviewItems] = useState<ParsedImportItem[]>([]);
  const [previewSource, setPreviewSource] = useState<string>("csv");
  const [previewFileName, setPreviewFileName] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);

  const [skoobLink, setSkoobLink] = useState("");
  const [skoobPastedText, setSkoobPastedText] = useState("");
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [localBooks, setLocalBooks] = useState<Omit<LocalBookFile, "data">[]>([]);
  const [userEmail, setUserEmail] = useState("");
  const [ebookLicenseConfirmed, setEbookLicenseConfirmed] = useState(false);
  const [ebookLicenseType, setEbookLicenseType] = useState<"dominio-publico" | "creative-commons" | "autorizado">("dominio-publico");
  const [checkingEbookLicense, setCheckingEbookLicense] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await fetch("/api/calendario/import", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setBatches(data.batches || []);
      }
    } catch {
      // ignore
    }
  };

  const loadLocalBooks = async () => {
    try {
      const list = await listLocalBookFiles();
      setLocalBooks(list);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetch("/api/calendario/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.email && setUserEmail(d.email));
    loadHistory();
    loadLocalBooks();
  }, []);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseSkoobOrGenericCsv(text);
    if (parsed.length === 0) {
      toast.error("Não encontramos livros nesse CSV. Verifique as colunas (Título, Autor, Páginas, Nota, Status).");
      return;
    }
    setPreviewItems(parsed);
    setPreviewSource("skoob-csv");
    setPreviewFileName(file.name);
    toast.success(`${parsed.length} livros prontos para revisar e importar!`);
  };

  const handleKindleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const isClippings = text.includes("==========");
    const parsed = isClippings ? parseKindleClippings(text) : parseSkoobOrGenericCsv(text);
    if (parsed.length === 0) {
      toast.error("Não foi possível ler os livros/destaques do arquivo do Kindle.");
      return;
    }
    setPreviewItems(parsed);
    setPreviewSource(isClippings ? "kindle-clippings" : "kindle-csv");
    setPreviewFileName(file.name);
    toast.success(`${parsed.length} livros do Kindle reconhecidos!`);
  };

  const handleSkoobLinkOrText = () => {
    const raw = skoobPastedText.trim() || skoobLink.trim();
    if (!raw) {
      toast.error("Cole o link do e-mail do Skoob ou o texto/CSV exportado.");
      return;
    }

    // Se colou linhas CSV/TSV, processa diretamente
    if (raw.includes("\n") && (raw.includes(";") || raw.includes(","))) {
      const parsed = parseSkoobOrGenericCsv(raw);
      if (parsed.length > 0) {
        setPreviewItems(parsed);
        setPreviewSource("skoob-link");
        setPreviewFileName("link-skoob");
        toast.success(`${parsed.length} livros extraídos!`);
        return;
      }
    }

    // Se colou um link com lista de títulos ou URL do Skoob
    if (raw.startsWith("http")) {
      toast.info("Link registrado! Para puxar toda sua estante com notas e resenhas de uma vez, exporte o CSV pela extensão ou cole o conteúdo exportado abaixo.");
      return;
    }

    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const items: ParsedImportItem[] = lines.map((line) => {
      const [title, author] = line.split(" - ");
      return { title: title.trim(), author: author?.trim(), status: "lido" };
    });
    setPreviewItems(items);
    setPreviewSource("skoob-link");
    setPreviewFileName("colado-skoob");
    toast.success(`${items.length} títulos preparados para importação!`);
  };

  const handleConfirmImport = async () => {
    if (previewItems.length === 0) return;
    setIsImporting(true);
    try {
      const res = await fetch("/api/calendario/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: previewSource,
          fileName: previewFileName,
          duplicateMode,
          missingDateMode,
          items: previewItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao importar");
      if (userEmail) invalidateReadingDataCache(userEmail);
      toast.success(
        `Importação concluída: ${data.importedCount} novos, ${data.updatedCount} atualizados, ${data.skippedCount} ignorados.`
      );
      setPreviewItems([]);
      await loadHistory();
    } catch (err: any) {
      toast.error(err?.message || "Erro ao importar livros");
    } finally {
      setIsImporting(false);
    }
  };

  const handleUndoBatch = async (batchId: string) => {
    try {
      const res = await fetch(`/api/calendario/import?batchId=${encodeURIComponent(batchId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao desfazer");
      if (userEmail) invalidateReadingDataCache(userEmail);
      toast.success("Importação desfeita com sucesso!");
      await loadHistory();
    } catch {
      toast.error("Não foi possível desfazer esta importação");
    }
  };

  const handleUploadEbook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ebookLicenseConfirmed) {
      toast.error("Confirme que o livro é de domínio público ou possui licença antes de enviar.");
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (ext !== "epub" && ext !== "pdf" && ext !== "txt") {
      toast.error("Formato inválido. Envie arquivos .epub, .pdf ou .txt.");
      return;
    }

    try {
      setCheckingEbookLicense(true);
      const checkRes = await fetch("/api/calendario/check-public-domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: file.name, fileName: file.name }),
      });
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (checkData.status === "protected_recent" && ebookLicenseType === "dominio-publico") {
          toast.error(
            checkData.message ||
              "Obra recente protegida por direitos autorais detectada no Google Livros. Envio bloqueado como domínio público."
          );
          return;
        }
      }
      setCheckingEbookLicense(false);

      const buffer = await file.arrayBuffer();
      const title = file.name.replace(/\.(epub|pdf|txt)$/i, "").replace(/[-_]+/g, " ").trim();
      const id = `book_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      await saveLocalBookFile({
        id,
        title,
        fileName: file.name,
        fileType: ext,
        size: file.size,
        data: buffer,
        addedAt: new Date().toISOString(),
        lastPage: 1,
        lastPercent: 0,
        lastChapterIndex: 0,
      });

      // Também registra na estante (reading_data) como "lendo"
      await fetch("/api/calendario/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: `arquivo-${ext}`,
          fileName: file.name,
          duplicateMode: "skip",
          items: [{ title, status: "lendo" }],
        }),
      });
      if (userEmail) invalidateReadingDataCache(userEmail);

      await loadLocalBooks();
      toast.success(`"${title}" salvo na sua biblioteca privada! Clique em Ler agora.`);
    } catch (err) {
      console.error(err);
      toast.error("Erro ao salvar o arquivo na biblioteca");
    } finally {
      setCheckingEbookLicense(false);
    }
  };

  const handleRemoveLocalBook = async (id: string) => {
    await deleteLocalBookFile(id);
    await loadLocalBooks();
    toast.success("Arquivo removido do aparelho");
  };

  return (
    <div className="caderno-route papel-amassado-bg min-h-screen pb-24 text-[#122D34]">
      <CadernoPageHeader
        eyebrow="CADERNO DE LEITURAS · BIBLIOTECA"
        title="Importar livros"
        description="Você pode exportar seus livros de outras plataformas (Skoob, Goodreads, Papel Amassado ou Kindle) e importar os arquivos aqui para adicionar ou atualizar sua estante."
      />

      <CalendarioAppBar />

      <div className="mx-auto max-w-5xl px-4 space-y-6">
        <div className="rounded-3xl border border-[#86C7C6]/50 bg-[#F2FAF9] px-5 py-4 text-xs sm:text-sm text-[#122D34] shadow-sm flex items-start gap-3">
          <Sparkles size={18} className="text-[#2E6F73] shrink-0 mt-0.5" />
          <p>
            <strong>Dica:</strong> você pode <strong>exportar</strong> sua biblioteca em CSV ou TXT (Skoob, Goodreads,
            Papel Amassado, Kindle) e <strong>importar arquivos</strong> aqui — incluindo EPUB, PDF e TXT na aba de
            biblioteca privada. Se o livro já estiver na sua estante, selecione{" "}
            <strong>&ldquo;Atualizar dados existentes&rdquo;</strong> antes de confirmar.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/calendario"
            className="inline-flex items-center gap-2 rounded-full border border-[#2E6F73]/20 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-[#2E6F73] shadow-sm hover:bg-[#D5EFED]/60"
          >
            <ArrowLeft size={14} /> Voltar ao Calendário
          </Link>
          <Link
            href="/calendario/leitor"
            className="inline-flex items-center gap-2 rounded-full bg-[#2E6F73] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-sm hover:bg-[#23575b]"
          >
            <BookOpen size={14} /> Abrir Leitor Embutido ({localBooks.length})
          </Link>
        </div>

        {/* Abas estilo app */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-3xl bg-white p-2 border border-[rgba(18,45,52,0.12)] shadow-sm">
          {[
            { id: "csv", label: "Skoob CSV", icon: FileUp },
            { id: "skoob-link", label: "Link / E-mail", icon: Link2 },
            { id: "kindle", label: "Kindle", icon: Tablet },
            { id: "arquivos", label: "EPUB / PDF / TXT", icon: Upload },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-xs font-bold transition-all ${
                  active ? "bg-[#86C7C6] text-white shadow-sm" : "text-[#122D34]/70 hover:bg-[#F2FAF9]"
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Conteúdo da aba selecionada */}
        <div className="rounded-3xl border border-[rgba(18,45,52,0.12)] bg-white p-6 sm:p-8 shadow-[0_14px_40px_rgba(46,111,115,0.06)] space-y-5">
          {activeTab === "csv" && (
            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold text-[#C88196]">Arquivo CSV (Skoob, Goodreads ou Papel Amassado)</h2>
              <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#86C7C6] bg-[#F2FAF9] p-8 cursor-pointer hover:bg-[#D5EFED]/50 transition">
                <FileUp size={32} className="text-[#2E6F73]" />
                <span className="text-sm font-bold text-[#2E6F73]">Selecionar CSV</span>
                <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvUpload} />
              </label>
            </div>
          )}

          {activeTab === "skoob-link" && (
            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold text-[#C88196]">Link ou lista do Skoob</h2>
              <Input
                placeholder="Link do Skoob"
                value={skoobLink}
                onChange={(e) => setSkoobLink(e.target.value)}
                className="h-12 rounded-xl"
              />
              <textarea
                rows={5}
                placeholder="Conteúdo da estante"
                value={skoobPastedText}
                onChange={(e) => setSkoobPastedText(e.target.value)}
                className="w-full rounded-xl border border-[#2E6F73]/20 p-3 text-sm"
              />
              <Button type="button" onClick={handleSkoobLinkOrText} className="rounded-full bg-[#2E6F73] text-white px-6">
                <Sparkles size={15} className="mr-2" /> Importar
              </Button>
            </div>
          )}

          {activeTab === "kindle" && (
            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold text-[#C88196]">Clippings do Kindle</h2>
              <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#86C7C6] bg-[#F2FAF9] p-8 cursor-pointer hover:bg-[#D5EFED]/50 transition">
                <Tablet size={32} className="text-[#2E6F73]" />
                <span className="text-sm font-bold text-[#2E6F73]">Selecionar arquivo TXT ou CSV</span>
                <input type="file" accept=".txt,.csv,text/plain,text/csv" className="hidden" onChange={handleKindleUpload} />
              </label>
            </div>
          )}

          {activeTab === "arquivos" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-extrabold text-[#C88196]">Biblioteca privada</h2>
                <span className="rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] px-3 py-1 text-[11px] font-bold text-[#2E6F73]">
                  Somente domínio público ou obras licenciadas · Sem pirataria
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <label className="font-bold text-[#2E6F73] block">Tipo de licença do arquivo:</label>
                <select
                  value={ebookLicenseType}
                  onChange={(e) => setEbookLicenseType(e.target.value as any)}
                  className="w-full rounded-2xl border border-[#2E6F73]/20 bg-white px-3 py-2 text-xs font-bold text-[#122D34]"
                >
                  <option value="dominio-publico">Domínio público (verificado automaticamente no Google Livros)</option>
                  <option value="creative-commons">Licença aberta (Creative Commons)</option>
                  <option value="autorizado">Obra própria ou com autorização de uso</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl border border-[#2E6F73]/15 bg-[#F2FAF9] p-3.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={ebookLicenseConfirmed}
                  onChange={(e) => setEbookLicenseConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#2E6F73]"
                />
                <span>
                  Declaro que este arquivo é de <strong>domínio público</strong>, <strong>licença aberta (Creative Commons)</strong> ou <strong>obra própria/autorizada</strong>. Não é permitido subir livros piratas.
                </span>
              </label>

              <label
                className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#C88196]/60 bg-[#F2FAF9] p-8 transition ${
                  ebookLicenseConfirmed && !checkingEbookLicense ? "cursor-pointer hover:bg-[#D5EFED]/50" : "cursor-not-allowed opacity-60"
                }`}
              >
                {checkingEbookLicense ? (
                  <Loader2 size={32} className="animate-spin text-[#2E6F73]" />
                ) : (
                  <Upload size={32} className="text-[#C88196]" />
                )}
                <span className="text-sm font-bold text-[#2E6F73]">
                  {checkingEbookLicense
                    ? "Verificando obra no Google Livros..."
                    : ebookLicenseConfirmed
                      ? "Adicionar EPUB, PDF ou TXT"
                      : "Marque a declaração de licença acima para enviar"}
                </span>
                <input
                  type="file"
                  accept=".epub,.pdf,.txt"
                  disabled={!ebookLicenseConfirmed}
                  className="hidden"
                  onChange={handleUploadEbook}
                />
              </label>

              {localBooks.length > 0 && (
                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#2E6F73]">Sua Biblioteca Privada</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {localBooks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#2E6F73]/15 bg-[#F2FAF9] p-4"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">{b.title}</p>
                          <p className="text-[11px] uppercase text-[#2E6F73] font-bold">
                            {b.fileType} · {(b.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            href={`/calendario/leitor?bookId=${encodeURIComponent(b.id)}`}
                            className="rounded-full bg-[#2E6F73] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#23575b]"
                          >
                            Ler
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleRemoveLocalBook(b.id)}
                            className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Remover arquivo"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pré-visualização de importação + tratamento de repetidos */}
          {previewItems.length > 0 && (
            <div className="mt-6 rounded-2xl border border-[#86C7C6] bg-[#F2FAF9] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-[#2E6F73]">
                    {previewItems.length} livros prontos para importar
                  </h3>
                  <p className="text-xs text-[#122D34]/70">Escolha como tratar livros que já existem na sua estante:</p>
                </div>
                <select
                  value={duplicateMode}
                  onChange={(e) => setDuplicateMode(e.target.value as any)}
                  className="rounded-xl border border-[#2E6F73]/25 bg-white px-3 py-2 text-xs font-bold text-[#122D34]"
                >
                  <option value="skip">Pular edições repetidas</option>
                  <option value="update">Atualizar dados existentes</option>
                  <option value="duplicate">Importar como nova cópia</option>
                </select>
              </div>

              {previewItems.some((item) => !item.endDate && !item.startDate) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-xs text-[#122D34]">
                  <div>
                    <p className="font-bold text-amber-900">
                      Este arquivo tem livros sem data de leitura (ex.: Date Read vazio).
                    </p>
                    <p className="text-amber-900/80">
                      Livros &ldquo;read&rdquo; entram como Lidos, &ldquo;currently-reading&rdquo; como Lendo e &ldquo;to-read&rdquo; como Planejados (Metas).
                    </p>
                  </div>
                  <select
                    value={missingDateMode}
                    onChange={(e) => setMissingDateMode(e.target.value as any)}
                    className="rounded-xl border border-amber-400/60 bg-white px-3 py-2 text-xs font-bold text-[#122D34]"
                  >
                    <option value="none">Salvar apenas na estante (não contar em {new Date().getFullYear()})</option>
                    <option value="previous-year">Contar como ano anterior ({new Date().getFullYear() - 1})</option>
                    <option value="current-month">Marcar no mês atual do calendário ({new Date().getFullYear()})</option>
                  </select>
                </div>
              )}

              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {previewItems.slice(0, 30).map((item, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-white p-3 text-xs border border-[#2E6F73]/10">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{item.title}</p>
                      <p className="text-[#122D34]/60 truncate">
                        {item.author || "Autor não informado"} · {item.status}
                        {item.highlights?.length ? ` · ${item.highlights.length} citação(ões)` : ""}
                      </p>
                    </div>
                    {item.rating ? (
                      <span className="rounded-full bg-[#D5EFED] px-2.5 py-0.5 font-bold text-[#2E6F73]">★ {item.rating}</span>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={isImporting}
                  className="rounded-full bg-[#2E6F73] text-white px-6"
                >
                  {isImporting ? <Loader2 size={15} className="mr-2 animate-spin" /> : <CheckCircle2 size={15} className="mr-2" />}
                  Confirmar importação
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewItems([])}
                  className="rounded-full"
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Histórico e Desfazer Importação */}
        <div className="rounded-3xl border border-[rgba(18,45,52,0.12)] bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <History size={18} className="text-[#2E6F73]" />
            <h3 className="text-lg font-extrabold text-[#C88196]">Histórico de Importações</h3>
          </div>
          {batches.length === 0 ? (
            <p className="text-sm text-[#122D34]/60">Nenhuma importação realizada ainda.</p>
          ) : (
            <div className="space-y-2">
              {batches.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F2FAF9] p-3.5 border border-[#2E6F73]/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText size={16} className="text-[#2E6F73] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{b.file_name || b.source}</p>
                      <p className="text-[11px] text-[#122D34]/60">
                        {b.imported_count} livros · {new Date(b.created_at).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUndoBatch(b.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <RotateCcw size={12} /> Desfazer importação
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
