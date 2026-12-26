"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ArrowRight, BookOpen } from "lucide-react";

function marcarAberturaVista() {
  try {
    window.sessionStorage.setItem("clube_home_splash_v2", "1");
  } catch {
    // A abertura continua disponível quando o armazenamento está bloqueado.
  }
}

export function AppSplash() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(pathname === "/");
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (pathname !== "/") {
      setVisible(false);
      return;
    }

    try {
      const seen = window.sessionStorage.getItem("clube_home_splash_v2");
      if (seen) {
        setVisible(false);
        return;
      }
    } catch {
      // ignore
    }

    setVisible(true);
    const openTimer = window.setTimeout(() => setOpening(true), 3200);
    const hideTimer = window.setTimeout(() => {
      marcarAberturaVista();
      setVisible(false);
    }, 3900);

    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(hideTimer);
    };
  }, [pathname]);

  const abrirAgora = () => {
    marcarAberturaVista();
    setOpening(true);
    window.setTimeout(() => setVisible(false), 650);
  };

  if (!visible) return null;

  return (
    <div
      onClick={abrirAgora}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") abrirAgora();
      }}
      aria-label="Entrar no Clube das Leitoras"
      className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center overflow-hidden bg-[#F2FAF9] cursor-pointer transition-all duration-700 ease-in-out ${
        opening ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="pointer-events-none absolute -top-32 -right-24 h-80 w-80 rounded-full bg-[#86C7C6]/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#86C7C6]/25 blur-3xl" />
      <div className="pointer-events-none absolute top-[9%] left-[8%] h-16 w-16 rounded-full border border-[#2E6F73]/15" />
      <div className="pointer-events-none absolute bottom-[12%] right-[8%] h-24 w-24 rounded-full border border-[#2E6F73]/15" />

      <div className="relative z-10 flex w-[calc(100%-2.5rem)] max-w-[440px] flex-col items-center overflow-hidden rounded-[2rem] border border-[#2E6F73]/15 bg-white/85 px-7 py-9 text-center shadow-[0_24px_80px_rgba(18,45,52,0.10)] sm:px-12 sm:py-12">
        <div className="absolute -top-16 -right-16 h-36 w-36 rounded-full border border-[#2E6F73]/15" />
        <span className="mb-5 inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73]">
          <BookOpen size={15} aria-hidden="true" /> Brasília · DF
        </span>

        <div className="mb-5 flex h-28 w-28 items-center justify-center rounded-[2rem] bg-[#D5EFED] p-4 sm:h-32 sm:w-32">
          <Image
            src="/logo-clube-leitoras.png"
            alt=""
            width={124}
            height={124}
            priority
            className="h-full w-full object-contain"
          />
        </div>

        <h2 className="text-4xl sm:text-5xl font-extrabold tracking-[-0.055em] leading-[1.05] text-[#122D34]">
          Clube das <span className="block text-[#2E6F73]">Leitoras</span>
        </h2>

        <p className="mt-5 max-w-xs text-sm leading-relaxed text-[#122D34]/75 sm:text-base">
          Um cantinho para compartilhar leituras, encontros e boas conversas.
        </p>

        <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#2E6F73] px-6 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white shadow-sm">
          Toque para entrar <ArrowRight size={14} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
