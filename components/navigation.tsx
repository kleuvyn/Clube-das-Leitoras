"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, User, Menu, X, ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { ConchinhasWidget } from "@/components/ConchinhasWidget";

interface NavLinkItem {
  label: string;
  href: string;
}

const PUBLIC_LINKS: NavLinkItem[] = [
  { label: "Livros do Mês", href: "/livros-do-mes" },
  { label: "A gente falou na roda", href: "/a-gente-falou-na-roda" },
  { label: "Nossas Parcerias", href: "/nossas-parcerias" },
  { label: "Empreendedoras", href: "/empreendedoras" },
  { label: "Escritoras", href: "/escritoras" },
];

const MEMBER_LINKS: NavLinkItem[] = [
  ...PUBLIC_LINKS,
  { label: "Eventos", href: "/eventos" },
  { label: "Quero falar na roda", href: "/quero-falar-na-roda" },
  { label: "Roda On-line", href: "/roda-on-line" },
  { label: "O livro deste mês será:", href: "/o-livro-deste-mes-sera" },
  { label: "Eu vou ganhar", href: "/eu-vou-ganhar" },
  { label: "Páginas Literárias", href: "/paginas-literarias" },
  { label: "Carteirinha", href: "/carteirinha" },
];

const LOJA_LINKS: NavLinkItem[] = [
  { label: "Produtos", href: "/lojinha#produtos" },
  { label: "O Clube", href: "/" },
];

export function Navigation() {
  const router = useRouter();
  const pathname = usePathname();
  const { count, setIsCartOpen } = useCart();
  const isLojinhaPage = pathname?.startsWith("/lojinha");

  const [scrolled, setScrolled] = useState(false);
  const [isLogged, setIsLogged] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return match ? decodeURIComponent(match[1]) : null;
    };
    const email = getCookie("clube-user-email");
    setIsLogged(!!email);
    const nome = getCookie("clube-user-name");
    setUserName(nome ? nome.split(" ")[0] : null);
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setIsLogged(false);
    setIsMenuOpen(false);
    router.push("/");
    router.refresh();
  };

  const links = isLojinhaPage
    ? LOJA_LINKS
    : isLogged
      ? MEMBER_LINKS
      : PUBLIC_LINKS;

  const isLinkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.includes("#")) return pathname === "/lojinha";
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  return (
    <nav
      className={`sticky top-0 z-100 transition-colors duration-300 ${
        scrolled || isMenuOpen
          ? "bg-[#F2FAF9]/95 backdrop-blur-md py-2 border-b border-[#2E6F73]/15 shadow-sm"
          : "bg-[#86C7C6]/95 backdrop-blur-sm py-2.5 border-b border-[#122D34]/10"
      }`}
    >
      <div className="w-full px-4 md:px-8 lg:px-12">
        {/* LINHA 1: LOGO + AÇÕES */}
        <div className="flex items-center justify-between gap-4">
          {/* LOGO */}
          <Link
            href="/"
            className="flex items-center gap-3 group shrink-0"
            onClick={() => setIsMenuOpen(false)}
          >
            <div className="relative w-14 h-14 sm:w-20 sm:h-20 shrink-0">
              <Image
                src="/logo-clube-leitoras-completa.png"
                alt="Logo Clube das Leitoras"
                width={773}
                height={768}
                className="h-full w-full object-contain transition-transform group-hover:scale-105"
                priority
              />
            </div>
            <div className="hidden min-[380px]:flex flex-col">
              <span className="font-alice font-extrabold text-base md:text-lg leading-none whitespace-nowrap tracking-tight">
                <span className="text-[#C88196]">Clube das</span>{" "}
                <span className="text-[#2E6F73]">Leitoras</span>
              </span>
              <span className="text-[9px] uppercase tracking-[0.28em] mt-0.5 font-bold whitespace-nowrap text-[#122D34]/65">
                {isLojinhaPage ? "LOJA · BRASÍLIA · DF" : "BRASÍLIA · DF"}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 ml-auto">
          <ConchinhasWidget />
          {/* AÇÕES À DIREITA (DESKTOP) */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isLojinhaPage && (
              <button
                onClick={() => setIsCartOpen(true)}
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] bg-[#2E6F73] text-white px-4 py-2 rounded-full hover:bg-[#122D34] transition-colors whitespace-nowrap"
              >
                <ShoppingBag size={12} /> Sacola ({count})
              </button>
            )}

            {isLogged ? (
              <>
                <Link
                  href="/meu-perfil"
                  className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#122D34] bg-white/85 hover:bg-white px-3.5 py-2 rounded-full border border-[#2E6F73]/15 transition-colors whitespace-nowrap"
                >
                  Meu Perfil
                </Link>
                <a
                  href="https://umapenca.com/clubedasleitoras/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold uppercase tracking-[0.18em] text-white bg-[#2E6F73] hover:bg-[#122D34] px-4 py-2 rounded-full transition-colors whitespace-nowrap"
                >
                  Loja
                </a>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white bg-[#122D34] hover:bg-[#2E6F73] px-4 py-2 rounded-full transition-colors whitespace-nowrap"
                >
                  Sair
                </button>
              </>
            ) : (
              <>
                <a
                  href="https://umapenca.com/clubedasleitoras/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#122D34] bg-white/85 hover:bg-white px-4 py-2 rounded-full border border-[#2E6F73]/15 transition-colors whitespace-nowrap"
                >
                  Loja
                </a>
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white bg-[#122D34] hover:bg-[#2E6F73] px-5 py-2 rounded-full transition-colors whitespace-nowrap"
                >
                  <User size={12} /> Entrar
                </Link>
              </>
            )}
          </div>

          {/* BOTÃO MOBILE */}
          <div className="lg:hidden flex items-center gap-2 ml-auto">
            {isLojinhaPage && (
              <button
                onClick={() => setIsCartOpen(true)}
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-[#2E6F73] text-white px-3.5 py-2 rounded-full"
              >
                <ShoppingBag size={12} /> ({count})
              </button>
            )}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 rounded-full bg-white/70 text-[#122D34] hover:bg-white transition-colors"
              aria-label={isMenuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
            >
              {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
          </div>
        </div>

        {/* LINHA 2: LINKS CENTRALIZADOS NO DESKTOP */}
        <div className="hidden lg:flex flex-wrap items-center justify-center gap-1.5 border-t border-[#122D34]/10 pt-2 mt-2">
          {links.map((item) => {
            const active = isLinkActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all shrink-0 ${
                  active
                    ? "bg-white text-[#122D34] shadow-xs"
                    : "text-[#122D34]/80 hover:text-[#122D34] hover:bg-white/50"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* MENU MOBILE (SEM SUBMENUS) */}
      {isMenuOpen && (
        <div id="mobile-navigation" className="lg:hidden absolute top-full left-0 w-full bg-[#F2FAF9] border-t border-[#2E6F73]/15 shadow-2xl overflow-y-auto max-h-[75dvh]">
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {links.map((item) => {
                const active = isLinkActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMenuOpen(false)}
                    className={`px-4 py-3 rounded-2xl text-sm font-bold transition-colors ${
                      active
                        ? "bg-[#86C7C6] text-[#122D34]"
                        : "bg-white text-[#122D34]/85 border border-[#2E6F73]/12 hover:bg-[#D5EFED]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#2E6F73]/15 space-y-2.5">
              {isLogged ? (
                <>
                  {userName && (
                    <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-[#2E6F73] pb-1">
                      Olá, {userName}!
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/meu-perfil"
                      onClick={() => setIsMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#122D34] bg-white py-3 rounded-full border border-[#2E6F73]/20"
                    >
                      <User size={13} /> Meu Perfil
                    </Link>
                    <a
                      href="https://umapenca.com/clubedasleitoras/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white bg-[#2E6F73] py-3 rounded-full"
                    >
                      <ShoppingBag size={13} /> Loja
                    </a>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white bg-[#122D34] py-3.5 rounded-full"
                  >
                    <LogOut size={14} /> Sair da Conta
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="https://umapenca.com/clubedasleitoras/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#122D34] bg-white py-3.5 rounded-full border border-[#2E6F73]/20"
                  >
                    <ShoppingBag size={14} /> Loja
                  </a>
                  <Link
                    href="/login"
                    onClick={() => setIsMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white bg-[#122D34] py-3.5 rounded-full"
                  >
                    <User size={14} /> Entrar
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}