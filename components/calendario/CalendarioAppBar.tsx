"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, Bookmark, CalendarHeart, MessageCircle, Upload } from "lucide-react";

const TABS = [
  { href: "/calendario", label: "Caderno", icon: CalendarHeart, exact: true },
  { href: "/calendario/planejados", label: "Estante", icon: Bookmark },
  { href: "/calendario/feed", label: "Roda", icon: MessageCircle },
  { href: "/calendario/leitor", label: "Leitor", icon: BookOpen },
  { href: "/calendario/importar", label: "Importar", icon: Upload },
  { href: "/calendario/retrospectiva", label: "Memórias", icon: BarChart3 },
];

export function CalendarioAppBar() {
  const pathname = usePathname();

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-4 md:px-8 mb-5">
      <nav
        aria-label="Navegação do caderno de leituras"
        className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#2E6F73]/15 bg-white/90 p-1.5 shadow-[0_10px_28px_rgba(46,111,115,0.09)] backdrop-blur-md sm:rounded-full"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact ? pathname === tab.href : pathname?.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-extrabold transition-colors sm:px-4 sm:text-xs ${
                active
                  ? "bg-[#2E6F73] text-white shadow-sm"
                  : "text-[#122D34]/75 hover:bg-[#D5EFED]/70 hover:text-[#122D34]"
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
