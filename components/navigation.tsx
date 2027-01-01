"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import {
  LogOut,
  User,
  X,
  ShoppingBag,
  Home,
  BookOpen,
  MessageCircle,
  Calendar,
  CalendarHeart,
  LayoutGrid,
  Sparkles,
  Handshake,
  Store,
  Feather,
  Video,
  Vote,
  Gift,
  Award,
  IdCard,
  ChevronRight,
  Mic,
  CircleHelp,
} from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { ConchinhasWidget } from "@/components/ConchinhasWidget";

interface NavLinkItem {
  label: string;
  shortLabel?: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const PUBLIC_LINKS: NavLinkItem[] = [
  { label: "Livros do Mês", shortLabel: "Livros", href: "/livros-do-mes", icon: BookOpen },
  { label: "A gente falou na roda", shortLabel: "Na Roda", href: "/a-gente-falou-na-roda", icon: MessageCircle },
  { label: "Nossas Parcerias", shortLabel: "Parcerias", href: "/nossas-parcerias", icon: Handshake },
  { label: "Empreendedoras", href: "/empreendedoras", icon: Store },
  { label: "Escritoras", href: "/escritoras", icon: Feather },
];

const MEMBER_LINKS: NavLinkItem[] = [
  ...PUBLIC_LINKS,
  { label: "Caderno de leituras", shortLabel: "Caderno", href: "/calendario", icon: CalendarHeart },
  { label: "Eventos", href: "/eventos", icon: Calendar },
  { label: "Quero falar na roda", shortLabel: "Falar na Roda", href: "/quero-falar-na-roda", icon: Mic },
  { label: "Roda On-line", href: "/roda-on-line", icon: Video },
  { label: "O livro deste mês será:", shortLabel: "Votação", href: "/o-livro-deste-mes-sera", icon: Vote },
  { label: "Eu vou ganhar", shortLabel: "Sorteios", href: "/eu-vou-ganhar", icon: Gift },
  { label: "Páginas Literárias", shortLabel: "Páginas", href: "/paginas-literarias", icon: Award },
  { label: "Carteirinha", href: "/carteirinha", icon: IdCard },
];

const LOJA_LINKS: NavLinkItem[] = [
  { label: "Produtos", href: "/lojinha#produtos", icon: ShoppingBag },
  { label: "O Clube", href: "/", icon: Home },
];

export function Navigation({ onOpenTutorial }: { onOpenTutorial: () => void }) {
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
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMenuOpen]);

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

  const mobileLinks: NavLinkItem[] = isLojinhaPage || !isLogged
    ? links
    : [
        { label: "Meu Perfil", shortLabel: "Perfil", href: "/meu-perfil", icon: User },
        { label: "Carteirinha", href: "/carteirinha", icon: IdCard },
        { label: "Páginas Literárias", shortLabel: "Páginas", href: "/paginas-literarias", icon: Award },
        ...links.filter((item) => item.href !== "/carteirinha" && item.href !== "/paginas-literarias"),
      ];

  const isLinkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.includes("#")) return pathname === "/lojinha";
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const mobileTabs: Array<{
    key: string;
    label: string;
    href?: string;
    onClick?: () => void;
    active: boolean;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    badge?: number;
    external?: boolean;
  }> = isLojinhaPage
    ? [
        { key: "produtos", label: "Produtos", href: "/lojinha#produtos", active: pathname === "/lojinha", icon: Store },
        { key: "sacola", label: "Sacola", onClick: () => setIsCartOpen(true), active: false, icon: ShoppingBag, badge: count },
        { key: "clube", label: "O Clube", href: "/", active: pathname === "/", icon: Home },
        { key: "mais", label: "Menu", onClick: () => setIsMenuOpen((prev) => !prev), active: isMenuOpen, icon: LayoutGrid },
      ]
    : isLogged
      ? [
        ...mobileLinks.slice(0, 2).map((item) => ({
            key: item.href,
            label: item.shortLabel ?? item.label,
            href: item.href,
            active: isLinkActive(item.href),
            icon: item.icon,
          })),
          { key: "home", label: "Início", href: "/", active: pathname === "/", icon: Home },
        ...mobileLinks.slice(2).map((item) => ({
          key: item.href,
          label: item.shortLabel ?? item.label,
          href: item.href,
          active: isLinkActive(item.href),
          icon: item.icon,
        })),
        { key: "loja", label: "Loja", href: "https://umapenca.com/clubedasleitoras/", active: false, icon: ShoppingBag, external: true },
        { key: "sair", label: "Sair", onClick: handleLogout, active: false, icon: LogOut },
        { key: "mais", label: "Mais", onClick: () => setIsMenuOpen((prev) => !prev), active: isMenuOpen, icon: LayoutGrid },
        ]
      : [
          { key: "home", label: "Início", href: "/", active: pathname === "/", icon: Home },
          ...links.map((item) => ({
            key: item.href,
            label: item.shortLabel ?? item.label,
            href: item.href,
            active: isLinkActive(item.href),
            icon: item.icon,
          })),
          { key: "entrar", label: "Entrar", href: "/login", active: isLinkActive("/login"), icon: User },
          { key: "loja", label: "Loja", href: "https://umapenca.com/clubedasleitoras/", active: false, icon: ShoppingBag, external: true },
          { key: "mais", label: "Mais", onClick: () => setIsMenuOpen((prev) => !prev), active: isMenuOpen, icon: LayoutGrid },
        ];

  return (
    <>
      <nav
        className={`sticky top-0 z-100 transition-colors duration-300 ${
          scrolled || isMenuOpen
            ? "bg-[#F2FAF9]/95 backdrop-blur-md py-1.5 lg:py-2 border-b border-[#2E6F73]/15 shadow-sm"
            : "bg-[#86C7C6]/95 backdrop-blur-sm py-1.5 lg:py-2.5 border-b border-[#122D34]/10"
        }`}
      >
        <div className="w-full px-3.5 md:px-8 lg:px-12">
          {/* LINHA 1: LOGO + AÇÕES */}
          <div className="flex items-center justify-between gap-3">
            {/* LOGO */}
            <Link
              href="/"
              className="flex items-center gap-2.5 sm:gap-3 group shrink-0 active:scale-95 transition-transform"
              onClick={() => setIsMenuOpen(false)}
            >
              <div className="relative w-11 h-11 sm:w-16 sm:h-16 lg:w-20 lg:h-20 shrink-0">
                <Image
                  src="/logo-clube-leitoras-completa.png"
                  alt="Logo Clube das Leitoras"
                  width={773}
                  height={768}
                  className="h-full w-full object-contain transition-transform group-hover:scale-105"
                  priority
                />
              </div>
              <div className="flex flex-col">
                <span className="font-alice font-extrabold text-[15px] sm:text-base md:text-lg leading-none whitespace-nowrap tracking-tight">
                  <span className="text-[#C88196]">Clube das</span>{" "}
                  <span className="text-[#2E6F73]">Leitoras</span>
                </span>
                <span className="text-[8px] sm:text-[9px] uppercase tracking-[0.24em] mt-0.5 font-bold whitespace-nowrap text-[#122D34]/65">
                  {isLojinhaPage ? "LOJA · BRASÍLIA · DF" : "BRASÍLIA · DF"}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
              <ConchinhasWidget />
              <button
                type="button"
                onClick={onOpenTutorial}
                aria-label="Abrir tutorial do site"
                title="Como usar o site"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/85 p-2 text-[#122D34] border border-[#2E6F73]/15 hover:bg-white"
              >
                <CircleHelp size={18} aria-hidden="true" />
                <span className="hidden lg:inline text-[10px] font-bold uppercase tracking-[0.16em] pr-1">Ajuda</span>
              </button>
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

              {/* SACOLA MOBILE (SOMENTE NA LOJINHA) */}
              {isLojinhaPage && (
                <div className="lg:hidden flex items-center gap-1.5">
                  <button
                    onClick={() => setIsCartOpen(true)}
                    className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-[#2E6F73] text-white px-3 py-2 rounded-full active:scale-95 transition-transform"
                  >
                    <ShoppingBag size={13} /> ({count})
                  </button>
                </div>
              )}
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
      </nav>

      {/* MENU MOBILE ESTILO APP (BOTTOM SHEET) */}
      {isMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-110 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <button
            type="button"
            className="absolute inset-0 bg-[#122D34]/45 backdrop-blur-[2px] animate-in fade-in duration-200"
            onClick={() => setIsMenuOpen(false)}
            aria-label="Fechar menu"
          />
          <div
            id="mobile-navigation"
            className="relative w-full bg-[#F2FAF9] rounded-t-[2rem] border-t border-[#2E6F73]/20 shadow-2xl overflow-y-auto max-h-[82dvh] pb-[calc(1.25rem+env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-8 duration-250"
          >
            {/* Puxador visual */}
            <div className="sticky top-0 z-10 bg-[#F2FAF9]/95 backdrop-blur-sm pt-2.5 pb-2 px-5 flex flex-col items-center border-b border-[#2E6F73]/10">
              <div className="w-10 h-1.5 rounded-full bg-[#122D34]/15 mb-2.5" />
              <div className="w-full flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#2E6F73]">
                  Explorar o Clube
                </span>
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(false)}
                  className="p-1.5 rounded-full bg-white text-[#122D34]/70 hover:text-[#122D34] active:scale-95 transition-transform border border-[#2E6F73]/12"
                  aria-label="Fechar menu"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Cartão de perfil no topo quando logada */}
              {isLogged && (
                <Link
                  href="/meu-perfil"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#2E6F73]/15 shadow-xs active:scale-[0.98] transition-transform"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#D5EFED] text-[#2E6F73] flex items-center justify-center shrink-0">
                      <User size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#122D34] truncate">
                        {userName ? `Olá, ${userName}!` : "Meu Perfil"}
                      </p>
                      <p className="text-[11px] text-[#2E6F73] font-medium">
                        Ver perfil e configurações
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-[#122D34]/40 shrink-0" />
                </Link>
              )}

              {/* Grade de atalhos com ícones */}
              <div className="grid grid-cols-2 gap-2.5">
                {mobileLinks.map((item) => {
                  const active = isLinkActive(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className={`flex items-center gap-2.5 p-3.5 rounded-2xl text-xs font-bold leading-snug transition-all active:scale-95 ${
                        active
                          ? "bg-[#2E6F73] text-white shadow-sm"
                          : "bg-white text-[#122D34]/90 border border-[#2E6F73]/12 hover:bg-[#D5EFED]"
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          active ? "bg-white/20 text-white" : "bg-[#D5EFED]/70 text-[#2E6F73]"
                        }`}
                      >
                        <Icon size={16} />
                      </span>
                      <span className="line-clamp-2">{item.shortLabel ?? item.label}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Ações inferiores */}
              <div className="pt-2 border-t border-[#2E6F73]/15 space-y-2.5">
                {isLogged ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href="https://umapenca.com/clubedasleitoras/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white bg-[#2E6F73] py-3.5 rounded-2xl active:scale-95 transition-transform"
                    >
                      <ShoppingBag size={15} /> Loja
                    </a>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white bg-[#122D34] py-3.5 rounded-2xl active:scale-95 transition-transform"
                    >
                      <LogOut size={15} /> Sair
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href="https://umapenca.com/clubedasleitoras/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setIsMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#122D34] bg-white py-3.5 rounded-2xl border border-[#2E6F73]/20 active:scale-95 transition-transform"
                    >
                      <ShoppingBag size={15} /> Loja
                    </a>
                    <Link
                      href="/login"
                      onClick={() => setIsMenuOpen(false)}
                      className="inline-flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white bg-[#122D34] py-3.5 rounded-2xl active:scale-95 transition-transform"
                    >
                      <Sparkles size={15} /> Entrar
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BARRA DE NAVEGAÇÃO INFERIOR FIXA (ESTILO APP MOBILE, ROLÁVEL) */}
      <nav
        aria-label="Navegação rápida"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-100 bg-[#F2FAF9]/95 backdrop-blur-lg border-t border-[#2E6F73]/15 shadow-[0_-6px_24px_rgba(18,45,52,0.08)] pb-[env(safe-area-inset-bottom)] select-none"
      >
        <div
          className={
            isLojinhaPage
              ? "grid items-stretch h-16 px-1.5"
              : "flex items-stretch h-16 px-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory gap-0.5"
          }
          style={isLojinhaPage ? { gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` } : undefined}
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const itemClass = isLojinhaPage
              ? "flex items-center justify-center"
              : tab.key === "mais"
              ? "sticky right-0 z-10 flex items-center justify-center shrink-0 min-w-[4.5rem] px-1 bg-[#F2FAF9]"
              : "flex items-center justify-center shrink-0 min-w-[4.5rem] px-1 snap-start";
            const content = (
              <span className="flex flex-col items-center justify-center gap-1 w-full h-full active:scale-90 transition-transform">
                <span
                  className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                    tab.active ? "bg-[#86C7C6]/50 text-[#122D34]" : "text-[#122D34]/60"
                  }`}
                >
                  <Icon size={20} />
                  {typeof tab.badge === "number" && tab.badge > 0 && (
                    <span className="absolute -top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C88196] text-white text-[9px] font-extrabold flex items-center justify-center leading-none">
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] leading-none tracking-tight whitespace-nowrap ${
                    tab.active ? "font-extrabold text-[#122D34]" : "font-semibold text-[#122D34]/60"
                  }`}
                >
                  {tab.label}
                </span>
              </span>
            );

            if (tab.href) {
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  target={tab.external ? "_blank" : undefined}
                  rel={tab.external ? "noopener noreferrer" : undefined}
                  aria-current={tab.active ? "page" : undefined}
                  onClick={() => setIsMenuOpen(false)}
                  className={itemClass}
                >
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onClick}
                aria-expanded={tab.key === "mais" ? isMenuOpen : undefined}
                aria-controls={tab.key === "mais" ? "mobile-navigation" : undefined}
                className={itemClass}
              >
                {content}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}