"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen } from "lucide-react";

export function ConchinhasWidget() {
  const pathname = usePathname();
  const [isLogged, setIsLogged] = useState(false);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    const logged = document.cookie.split(";").some((cookie) => cookie.trim().startsWith("clube-user-email="));
    setIsLogged(logged);
    if (!logged) {
      setSaldo(null);
      return;
    }

    let active = true;
    const carregar = async () => {
      try {
        const response = await fetch("/api/paginasliterarias/saldo", { cache: "no-store" });
        if (!response.ok) throw new Error("Não foi possível carregar o saldo.");
        const data = await response.json();
        if (typeof data.saldo !== "number") throw new Error("Saldo inválido.");
        if (active) {
          setSaldo(data.saldo);
          setErro(false);
        }
      } catch (error) {
        console.error("[paginas] Erro ao carregar saldo:", error);
        if (active) {
          setSaldo(null);
          setErro(true);
        }
      }
    };
    void carregar();
    window.addEventListener("missoes:atualizadas", carregar);
    window.addEventListener("focus", carregar);
    return () => {
      active = false;
      window.removeEventListener("missoes:atualizadas", carregar);
      window.removeEventListener("focus", carregar);
    };
  }, [pathname]);

  if (!isLogged) return null;
  const descricao = erro ? "Saldo indisponível. Abra Páginas Literárias para tentar novamente." : "Ver minhas Páginas Literárias";
  return (
    <Link href="/paginas-literarias" title={descricao} aria-label={descricao} className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-2 text-xs font-extrabold text-[#2E6F73] border border-[#2E6F73]/20 whitespace-nowrap">
      <BookOpen size={15} aria-hidden="true" />
      <span>{erro ? "—" : saldo ?? "..."}</span>
      <span className="hidden sm:inline">Páginas</span>
    </Link>
  );
}
