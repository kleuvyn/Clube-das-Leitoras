"use client";

import { useEffect, useState } from "react";
import { BookOpen, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProgressModalProps {
  open: boolean;
  onClose: () => void;
  book: any;
  date?: string;
  dateLabel?: string;
  onSaved: () => Promise<void> | void;
}

export function ProgressModal({ open, onClose, book, date, dateLabel, onSaved }: ProgressModalProps) {
  const [mode, setMode] = useState<"page" | "percent" | "chapter">("page");
  const [page, setPage] = useState<number>(Number(book?.current_page || 0));
  const [totalPages, setTotalPages] = useState<number>(Number(book?.total_pages || 0));
  const [percent, setPercent] = useState<number>(Number(book?.progress_percent || 0));
  const [chapter, setChapter] = useState<number>(Number(book?.current_chapter || 0));
  const [totalChapters, setTotalChapters] = useState<number>(Number(book?.total_chapters || 10));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !book) return;
    setPage(Number(book?.current_page || 0));
    setTotalPages(Number(book?.total_pages || 0));
    setPercent(Number(book?.progress_percent || 0));
    setChapter(Number(book?.current_chapter || 0));
    setTotalChapters(Number(book?.total_chapters || 10));
    setNote("");
  }, [open, book]);

  if (!open || !book) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/calendario/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookName: book.book_name,
          mode,
          currentPage: page,
          totalPages,
          percent,
          chapter,
          totalChapters,
          note,
          date,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao atualizar progresso");
      toast.success(`Progresso salvo: ${data.percent}% (${data.currentPage} pág.)`);
      await onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Não foi possível salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-200 flex items-center justify-center bg-[#122D34]/45 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md rounded-3xl border border-[#86C7C6] bg-white p-6 shadow-2xl text-[#122D34] space-y-4">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 rounded-full p-1.5 text-[#122D34]/60 hover:bg-[#F2FAF9]">
          <X size={18} />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D5EFED] text-[#2E6F73]">
            <BookOpen size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#2E6F73]">
              {dateLabel ? `Registrar progresso · ${dateLabel}` : "Atualizar Progresso"}
            </p>
            <h3 className="font-extrabold text-base text-[#C88196] truncate">{book.book_name}</h3>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F2FAF9] p-1.5 text-xs font-bold">
          {[
            { id: "page", label: "Páginas" },
            { id: "percent", label: "Porcentagem" },
            { id: "chapter", label: "Capítulos" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id as any)}
              className={`rounded-xl py-2 transition ${mode === m.id ? "bg-[#2E6F73] text-white shadow-sm" : "text-[#122D34]/70"}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === "page" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Página atual</label>
              <Input type="number" min={0} value={page} onChange={(e) => setPage(Number(e.target.value) || 0)} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Total de páginas</label>
              <Input type="number" min={0} value={totalPages} onChange={(e) => setTotalPages(Number(e.target.value) || 0)} className="mt-1" />
            </div>
          </div>
        )}

        {mode === "percent" && (
          <div>
            <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Porcentagem lida ({percent}%)</label>
            <input
              type="range"
              min={0}
              max={100}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
              className="mt-2 w-full"
            />
          </div>
        )}

        {mode === "chapter" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Capítulo atual</label>
              <Input type="number" min={0} value={chapter} onChange={(e) => setChapter(Number(e.target.value) || 0)} className="mt-1" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Total de capítulos</label>
              <Input type="number" min={1} value={totalChapters} onChange={(e) => setTotalChapters(Number(e.target.value) || 1)} className="mt-1" />
            </div>
          </div>
        )}

        <div>
          <label className="text-[10px] font-bold uppercase text-[#2E6F73]">Pensamento rápido do momento</label>
          <Input
            placeholder="Ex: Esse capítulo me surpreendeu muito!"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1"
          />
        </div>

        <Button type="button" onClick={handleSave} disabled={saving} className="w-full rounded-full bg-[#2E6F73] text-white h-11 font-bold">
          {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : null}
          Salvar avanço
        </Button>
      </div>
    </div>
  );
}
