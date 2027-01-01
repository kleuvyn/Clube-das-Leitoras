"use client";

import { useState } from "react";
import { Dices, Play, Sparkles, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

interface TbrJarDialogProps {
  open: boolean;
  onClose: () => void;
  candidates: any[];
  onStartBook: (book: any) => Promise<void> | void;
}

export function TbrJarDialog({ open, onClose, candidates, onStartBook }: TbrJarDialogProps) {
  const [genreFilter, setGenreFilter] = useState("todos");
  const [maxPages, setMaxPages] = useState<string>("todos");
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<any | null>(null);

  if (!open) return null;

  const genres = Array.from(
    new Set(candidates.map((b) => String(b.genre || "").trim()).filter(Boolean))
  );

  const filtered = candidates.filter((b) => {
    if (genreFilter !== "todos" && String(b.genre || "").trim() !== genreFilter) return false;
    const pages = Number(b.total_pages || 0);
    if (maxPages === "curto" && pages > 250) return false;
    if (maxPages === "medio" && (pages <= 250 || pages > 450)) return false;
    if (maxPages === "longo" && pages <= 450) return false;
    return true;
  });

  const handleDraw = () => {
    if (filtered.length === 0) return;
    setSpinning(true);
    setPicked(null);

    let ticks = 0;
    const interval = setInterval(() => {
      const random = filtered[Math.floor(Math.random() * filtered.length)];
      setPicked(random);
      ticks++;
      if (ticks >= 10) {
        clearInterval(interval);
        const finalPick = filtered[Math.floor(Math.random() * filtered.length)];
        setPicked(finalPick);
        setSpinning(false);
      }
    }, 90);
  };

  return (
    <div className="fixed inset-0 z-200 flex items-center justify-center bg-[#122D34]/45 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md rounded-3xl border border-[#86C7C6] bg-[#F2FAF9] p-6 shadow-2xl text-[#122D34] space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#122D34]/60 hover:bg-white"
        >
          <X size={18} />
        </button>

        <div className="text-center space-y-1">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D5EFED] text-[#2E6F73]">
            <Dices size={24} />
          </div>
          <h3 className="text-2xl font-extrabold text-[#C88196]">Sortear próxima leitura</h3>
          <p className="text-xs text-[#122D34]/70">
            Deixe o potinho escolher sua próxima leitura entre {filtered.length} livro(s) desejados.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="rounded-xl border border-[#2E6F73]/20 bg-white px-3 py-2 font-bold"
          >
            <option value="todos">Todos os gêneros</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={maxPages}
            onChange={(e) => setMaxPages(e.target.value)}
            className="rounded-xl border border-[#2E6F73]/20 bg-white px-3 py-2 font-bold"
          >
            <option value="todos">Qualquer tamanho</option>
            <option value="curto">Curto (até 250 pág.)</option>
            <option value="medio">Médio (251–450 pág.)</option>
            <option value="longo">Calhamaço (+450 pág.)</option>
          </select>
        </div>

        <AnimatePresence mode="wait">
          {picked && (
            <motion.div
              key={picked.book_name}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-4 rounded-2xl border border-[#86C7C6] bg-white p-4 shadow-sm"
            >
              <img
                src={picked.cover_url || "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=300&auto=format&fit=crop"}
                alt={picked.book_name}
                className="h-24 w-16 rounded-lg object-cover shadow"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D5EFED] px-2 py-0.5 text-[10px] font-bold text-[#2E6F73]">
                  <Sparkles size={10} /> Sorteado!
                </span>
                <p className="font-extrabold text-sm leading-tight line-clamp-2">{picked.book_name}</p>
                <p className="text-xs opacity-65 truncate">{picked.author_name || picked.author || "Autor não informado"}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            onClick={handleDraw}
            disabled={spinning || filtered.length === 0}
            className="w-full rounded-full bg-[#2E6F73] text-white font-bold h-11"
          >
            <Dices size={16} className={`mr-2 ${spinning ? "animate-spin" : ""}`} />
            {spinning ? "Escolhendo um livro..." : picked ? "Sortear outro livro" : "Sortear leitura"}
          </Button>

          {picked && !spinning && (
            <Button
              type="button"
              onClick={async () => {
                await onStartBook(picked);
                onClose();
              }}
              className="w-full rounded-full bg-[#C88196] text-white font-bold h-11 hover:bg-[#b56d82]"
            >
              <Play size={15} className="mr-2" /> Começar a ler agora!
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
