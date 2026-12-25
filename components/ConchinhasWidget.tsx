"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen } from "lucide-react";
import { ConchinhaIcon, SeloBadge } from "@/components/SeloBadge";

interface WidgetState {
  conchinhas: number;
  seloCodigo: string;
  seloNome: string;
}

export function ConchinhasWidget() {
  const pathname = usePathname();
  const [isLogged, setIsLogged] = useState(false);
  const [data, setData] = useState<WidgetState | null>(null);

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return match ? decodeURIComponent(match[1]) : null;
    };
    const email = getCookie("clube-user-email");
    setIsLogged(!!email);
    if (!email) {
      setData(null);
      return;
    }

    let cancelado = false;
    fetch("/api/folhasliterarias", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (cancelado || !res?.meuPerfil) return;
        setData({
          conchinhas: res.meuPerfil.conchinhas ?? 0,
          seloCodigo: res.meuPerfil.selo?.codigo || "pe-na-areia",
          seloNome: res.meuPerfil.selo?.nome || "Pé na Areia",
        });
      })
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [pathname]);

  if (!isLogged || !data) return null;

  return (
    <Link
      href="/folhasliterarias"
      title="Ver suas Conchinhas Literárias, Ranking e Regras"
      className="group fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-2xl rounded-tr-none border-2 border-[#2E6F73]/30 bg-[#FFFDF8] px-4 py-3 shadow-[0_14px_34px_rgba(18,45,52,0.16)] transition-all hover:-translate-y-1 hover:border-[#2E6F73]"
    >
      {/* Dobra de folha literária no canto superior direito */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-0.5 -right-0.5 h-4 w-4 bg-[#86C7C6] shadow-xs"
        style={{ clipPath: "polygon(0 0, 0 100%, 100% 100%)" }}
      />

      {/* Ícone de página/livro */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D5EFED] text-[#2E6F73] border border-[#2E6F73]/15">
        <BookOpen size={18} />
      </div>

      {/* Contador de Conchinhas na folha */}
      <div className="pr-1 leading-tight space-y-1">
        <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
          Folha Literária
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-lg font-extrabold text-[#122D34] tabular-nums">
            {data.conchinhas}
            <ConchinhaIcon size={15} className="text-[#2E6F73]" />
          </span>
          <SeloBadge codigo={data.seloCodigo} nome={data.seloNome} size="sm" />
        </div>
      </div>
    </Link>
  );
}
