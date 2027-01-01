"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Navigation } from "@/components/navigation";
import { TutorialSite } from "@/components/TutorialSite";
import { Footer } from "@/components/footer";
import { CartProvider } from "@/hooks/use-cart";
import { registrarVisitaMissao } from "@/lib/missoes-client";
import { secaoMissao } from "@/lib/missoes-secoes";
import { ArrowUp } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const laranjaFolha = "#B06543";
const tutorialStorageKey = "clube-tutorial-nova-versao-2027";

const routeColors: Record<string, string> = {
  "/admin/lojinha": "#5B7C99",
  "/admin": "#B04D4A",
  "/": "#B04D4A",
  "/cronograma": "#967BB6",
  "/dicas": "#5B7C99",
  "/empreendedoras": "#967BB6",
  "/eventos": "#CC7222",
  "/livro-do-mes": "#8C7A66",
  "/lojinha": "#5B7C99",
  "/login": "#F4F1EE",
  "/parcerias": "#B04D4A",
  "/podcast": "#C08081",
  "/resenhas": "#E9C46A",
  "/rodaonline": "#4F5E46",
  "/votacao": "#B06543",
};

function getPageColor(pathname?: string | null) {
  if (!pathname) return laranjaFolha;
  for (const route of Object.keys(routeColors)) {
    if (route === "/" && pathname === "/") return routeColors[route];
    if (route !== "/" && pathname.startsWith(route)) return routeColors[route];
  }
  return laranjaFolha;
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function RootClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/recuperar-senha" || pathname === "/nova-senha" || pathname?.startsWith("/admin");
  const showSiteChrome = !isAuthPage;
  const isLojinhaPage = pathname === "/lojinha";
  const [pageColor, setPageColor] = useState(laranjaFolha);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const tutorialChecked = useRef(false);

  useEffect(() => {
    if (isAuthPage || tutorialChecked.current) return;
    tutorialChecked.current = true;
    try {
      if (localStorage.getItem(tutorialStorageKey) !== "visto") setShowTutorial(true);
    } catch (error) {
      console.warn("Não foi possível consultar a preferência do tutorial:", error);
    }
  }, [isAuthPage]);

  const handleTutorialChange = (open: boolean) => {
    setShowTutorial(open);
    if (!open) {
      try {
        localStorage.setItem(tutorialStorageKey, "visto");
      } catch (error) {
        console.warn("Não foi possível salvar a preferência do tutorial:", error);
      }
    }
  };

  useEffect(() => {
    setPageColor(getPageColor(pathname));
  }, [pathname]);

  useEffect(() => {
    const atualizar = () => setShowBackToTop(window.scrollY > 300);
    atualizar();
    window.addEventListener("scroll", atualizar, { passive: true });
    return () => window.removeEventListener("scroll", atualizar);
  }, []);

  useEffect(() => {
    const secao = pathname ? secaoMissao(pathname) : null;
    if (secao) void registrarVisitaMissao(secao);
  }, [pathname]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: any) => {
      event.preventDefault();
      setInstallPromptEvent(event);
      setShowInstallButton(true);
    };

    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setShowInstallButton(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    async function setupAdvancedPWA() {
      try {
        const registration = await navigator.serviceWorker.ready;

        if ('periodicSync' in registration) {
          try {
            await (registration as any).periodicSync.register('clube-leitoras-periodic-sync', {
              minInterval: 24 * 60 * 60 * 1000,
            });
          } catch (error) {
            console.warn('Periodic sync não disponível:', error);
          }
        }

        if ('sync' in registration) {
          try {
            await (registration as any).sync.register('clube-leitoras-background-sync');
          } catch (error) {
            console.warn('Background sync não disponível:', error);
          }
        }
      } catch (err) {
        console.error('SW ready failed', err);
      }
    }

    setupAdvancedPWA();
  }, []);

  const onInstallClick = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    const choiceResult = await installPromptEvent.userChoice;
    if (choiceResult.outcome === "accepted") {
      setShowInstallButton(false);
      setInstallPromptEvent(null);
    }
  };

  return (
    <CartProvider>
      <div
        className="font-alice antialiased"
      style={{
        ["--accent" as any]: pageColor,
        ["--page-color" as any]: pageColor,
        ["--page-color-05" as any]: hexToRgba(pageColor, 0.05),
        ["--page-color-10" as any]: hexToRgba(pageColor, 0.10),
        ["--page-color-15" as any]: hexToRgba(pageColor, 0.15),
        ["--page-color-20" as any]: hexToRgba(pageColor, 0.20),
        ["--page-color-30" as any]: hexToRgba(pageColor, 0.30),
        ["--page-color-40" as any]: hexToRgba(pageColor, 0.40),
        ["--page-color-60" as any]: hexToRgba(pageColor, 0.60),
        background: pathname === "/lojinha"
          ? "#FDFCFB url('https://www.transparenttextures.com/patterns/fabric-of-squares.png')"
          : '#F7F2EE',
        color: '#3D2B1F',
      }}
    >
      <div className={`fixed inset-0 z-[-1] pointer-events-none flex items-center justify-center scale-125 ${pathname === "/lojinha" ? "opacity-[0.02]" : "opacity-[0.06]"}`}>
        <Image
          src="/logo.png"
          alt="Logo"
          width={900}
          height={900}
          loading="eager"
          priority
          style={{ width: 275, height: 'auto' }}
          className="object-contain opacity-100"
        />
      </div>

      {showSiteChrome && <Navigation onOpenTutorial={() => setShowTutorial(true)} />}
      {showSiteChrome && <TutorialSite open={showTutorial} onOpenChange={handleTutorialChange} />}

      <main className="min-h-screen relative w-full">
        {children}
      </main>

      {showSiteChrome && <Footer />}

      {showBackToTop && showSiteChrome && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Voltar ao início da página"
          title="Voltar ao início"
          className={`fixed right-4 z-40 rounded-full bg-[#2E6F73]/95 backdrop-blur-sm p-3 text-white shadow-lg active:scale-95 transition-transform hover:bg-[#122D34] ${
            showInstallButton && !isLojinhaPage
              ? "bottom-[calc(8.75rem+env(safe-area-inset-bottom))] lg:bottom-20"
              : "bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-5"
          }`}
        >
          <ArrowUp size={20} />
        </button>
      )}

      {showInstallButton && showSiteChrome && !isLojinhaPage && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-40">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#122D34] text-white px-4 py-2.5 shadow-xl border border-white/10">
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight truncate">Instalar o app</p>
              <p className="text-[11px] text-white/75 leading-tight truncate">Acesso rápido direto da tela inicial</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onInstallClick}
                className="rounded-xl bg-[#86C7C6] text-[#122D34] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider active:scale-95 transition-transform"
              >
                Instalar
              </button>
              <button
                type="button"
                onClick={() => setShowInstallButton(false)}
                aria-label="Fechar aviso de instalação"
                className="rounded-lg px-2 py-1 text-white/70 hover:text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      <Toaster richColors position="top-center" />
      <Analytics />
      <SpeedInsights />
    </div>
    </CartProvider>
  );
}
