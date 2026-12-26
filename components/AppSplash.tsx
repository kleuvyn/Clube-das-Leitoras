"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";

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
      className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center overflow-hidden bg-[#86C7C6] cursor-pointer transition-all duration-700 ease-in-out ${
        opening ? "-translate-y-full opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#D5EFED]/70" />
      <div className="pointer-events-none absolute top-14 left-10 h-16 w-16 rounded-full border-2 border-white/40 hidden sm:block" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-[#F7F1E6]/45" />

      <svg
        className="pointer-events-none absolute bottom-0 left-0 h-28 w-full opacity-95"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
      >
        <path
          d="M0,46 C260,110 520,0 780,58 C1040,115 1260,18 1440,62 L1440,120 L0,120 Z"
          fill="#F2FAF9"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl animate-in fade-in zoom-in-95 duration-700">
        <span className="mb-5 rounded-full bg-white/90 px-5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.34em] text-[#2E6F73] shadow-xs">
          Brasília · DF · Desde 2025
        </span>

        <div className="mb-6 rounded-[2rem] bg-white p-5 shadow-[0_24px_60px_rgba(18,45,52,0.16)] border-4 border-[#D5EFED]">
          <Image
            src="/logo-clube-leitoras-completa.png"
            alt="Clube das Leitoras"
            width={124}
            height={124}
            priority
            className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
          />
        </div>

        <h2 className="text-4xl sm:text-6xl font-extrabold uppercase tracking-[-0.045em] leading-[0.92] text-[#122D34]">
          Clube das <span className="block text-white mt-1">Leitoras</span>
        </h2>

        <div className="my-5 h-px w-20 bg-[#122D34]/25" />

        <p className="text-sm sm:text-base font-medium text-[#122D34]/85 leading-relaxed max-w-md">
          &ldquo;Onde a última página é apenas o convite para um café e uma boa conversa.&rdquo;
        </p>

        <span className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#122D34] px-6 py-2.5 text-[10px] font-bold uppercase tracking-[0.26em] text-white shadow-md">
          Toque para entrar · Abrindo a edição
        </span>
      </div>
    </div>
  );
}
