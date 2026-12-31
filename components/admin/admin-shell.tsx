'use client';

import { useAdmin } from '@/lib/admin-context';
import { Button } from '@/components/ui/button';
import {
  LogOut,
  Menu,
  Users,
  LayoutDashboard,
  BookOpen,
  Vote,
  Sparkles,
  ShoppingBag,
  ExternalLink,
  Calendar,
  Mic,
  ImageIcon,
  Handshake,
  Feather,
  Gift,
  Leaf,
  MessageSquare,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { logout, currentUser, isAdmin } = useAdmin();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    document.getElementById('admin-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);

  const handleLogout = () => {
    logout();
    window.location.replace('/');
  };

  const menuSections = [
    {
      category: 'O Clube',
      items: [
        { href: '/admin/livros-do-mes', label: 'Livros do Mês', icon: BookOpen },
        { href: '/admin/a-gente-falou-na-roda', label: 'A gente falou na roda', icon: Sparkles },
        { href: '/admin/nossas-parcerias', label: 'Nossas Parcerias', icon: Handshake },
        { href: '/admin/empreendedoras', label: 'Empreendedoras', icon: ShoppingBag },
        { href: '/admin/escritoras', label: 'Escritoras', icon: Feather },
      ],
    },
    {
      category: 'Espaço de Leitura',
      items: [
        { href: '/admin/roda-on-line', label: 'Roda On-line', icon: Users },
        { href: '/admin/quero-falar-na-roda', label: 'Quero falar na roda', icon: Mic },
        { href: '/admin/o-livro-deste-mes-sera', label: 'O livro deste mês será:', icon: Vote },
      ],
    },
    {
      category: 'Momentos do Clube',
      items: [
        { href: '/admin/eventos', label: 'Eventos', icon: Calendar },
        { href: '/admin/eu-vou-ganhar', label: 'Eu vou ganhar', icon: Gift },
        { href: '/paginas-literarias', label: 'Páginas Literárias', icon: Leaf, external: true },
      ],
    },
    {
      category: 'Gestão',
      items: [
        { href: '/admin/colaboradores', label: 'Leitoras & WhatsApp', icon: Users },
        { href: '/admin/solicitacoes', label: 'Solicitações', icon: Sparkles },
        { href: '/admin/comentarios', label: 'Comentários e moderação', icon: MessageSquare },
        { href: '/admin/carteirinha', label: 'Carteirinha', icon: ImageIcon },
        {
          href: 'https://umapenca.com/clubedasleitoras/',
          label: 'Loja (Umapenca)',
          icon: ShoppingBag,
          external: true,
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F2FAF9] text-[#122D34]">
      {menuOpen && (
        <div
          className="fixed inset-0 bg-[#122D34]/25 backdrop-blur-sm z-70 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside
        className={`
          fixed md:static inset-y-0 left-0 z-80 md:z-0 w-full max-w-[85vw] md:w-72 bg-white border-r border-[#D5EFED] flex flex-col
          transition-transform duration-300 transform ${menuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          ${menuOpen ? 'block' : 'hidden md:block'}
        `}
      >
        <div className="p-7 border-b border-[#D5EFED] bg-[#F2FAF9]/60">
          <Link href="/admin" onClick={() => setMenuOpen(false)}>
            <div className="flex items-center gap-3 mb-2 cursor-pointer">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white bg-[#2E6F73] shadow-sm">
                <LayoutDashboard size={18} />
              </div>
              <h1 className="font-bold text-xl tracking-tight text-[#122D34]">Clube Admin</h1>
            </div>
          </Link>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold text-[#2E6F73] uppercase tracking-[0.2em] truncate">
              {currentUser?.name || 'Curadoria'}
            </p>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-[#D5EFED] text-[#2E6F73]">
              {isAdmin ? 'Admin' : 'Colab'}
            </span>
          </div>
        </div>

        <nav className="flex-1 p-5 overflow-y-auto space-y-6">
          {menuSections.map((section) => (
            <div key={section.category}>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.35em] mb-3 ml-3 text-[#2E6F73]/60">
                {section.category}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const isActive = !item.external && pathname === item.href;
                  const Icon = item.icon;
                  if (item.external) {
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all flex items-center justify-between text-[#122D34]/70 hover:bg-[#F2FAF9] hover:text-[#2E6F73]"
                        onClick={() => setMenuOpen(false)}
                      >
                        <span className="flex items-center gap-3">
                          <Icon size={16} className="opacity-60" />
                          {item.label}
                        </span>
                        <ExternalLink size={12} className="opacity-40" />
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all flex items-center gap-3 ${
                        isActive
                          ? 'font-bold bg-[#D5EFED] text-[#2E6F73] shadow-sm'
                          : 'text-[#122D34]/70 hover:bg-[#F2FAF9] hover:text-[#2E6F73]'
                      }`}
                      onClick={() => setMenuOpen(false)}
                    >
                      <Icon size={16} className={isActive ? 'text-[#2E6F73]' : 'opacity-50'} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-5 border-t border-[#D5EFED]">
          <Button
            onClick={handleLogout}
            variant="ghost"
            className="w-full justify-start gap-3 text-rose-500 hover:bg-rose-50 hover:text-rose-600 font-bold uppercase text-[10px] tracking-widest rounded-xl"
          >
            <LogOut className="w-4 h-4" /> Sair
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 min-h-screen overflow-hidden">
        <header className="bg-white/90 backdrop-blur-md border-b border-[#D5EFED] px-6 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-2 hover:bg-[#F2FAF9] rounded-xl transition-colors text-[#2E6F73]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-bold text-xl tracking-tight text-[#122D34]">Painel de Curadoria</h2>
              <p className="text-[11px] font-medium text-[#2E6F73]/70">Clube das Leitoras · Aqua Splash</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/meu-perfil">
              <Button
                variant="outline"
                className="text-[10px] font-bold uppercase tracking-widest border-[#D5EFED] text-[#2E6F73] hover:bg-[#F2FAF9] rounded-full px-4"
              >
                Meu Perfil
              </Button>
            </Link>
            <Link href="/" target="_blank">
              <Button
                className="text-[10px] font-bold uppercase tracking-widest gap-2 bg-[#2E6F73] hover:bg-[#122D34] text-white rounded-full px-5"
              >
                Ver Site <ExternalLink size={14} />
              </Button>
            </Link>
          </div>
        </header>

        <div id="admin-scroll" className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}