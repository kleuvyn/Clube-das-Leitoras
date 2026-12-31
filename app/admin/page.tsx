import { db } from '@/lib/db';
import { contaInativa } from '@/lib/acesso-conta-db';
import {
  encontros,
  colaboradoras,
  livroDoMes,
  empreendedoras,
  escritoras,
  solicitacoes,
  dicas,
  votacoes,
  sorteiosParticipantes,
} from '@/lib/db/schema';
import React from 'react';
import Link from 'next/link';
import { count, eq } from 'drizzle-orm';
import {
  Book,
  Users,
  Calendar,
  ArrowRight,
  Sparkles,
  PenTool,
  Briefcase,
  Vote,
  Gift,
  MessageSquare,
  Leaf,
  ExternalLink,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const [
    encontrosRes,
    colabsRes,
    inativasRes,
    empreendedorasRes,
    livroDoMesRes,
    escritorasRes,
    solicitacoesPendentesRes,
    dicasRes,
    votacoesRes,
    sorteiosRes,
  ] = await Promise.all([
    db.select({ value: count() }).from(encontros),
    db.select({ value: count() }).from(colaboradoras),
    db.select({ value: count() }).from(colaboradoras).where(contaInativa()),
    db.select({ value: count() }).from(empreendedoras),
    db.select({ value: count() }).from(livroDoMes),
    db.select({ value: count() }).from(escritoras),
    db.select({ value: count() }).from(solicitacoes).where(eq(solicitacoes.status, 'pendente')),
    db.select({ value: count() }).from(dicas),
    db.select({ value: count() }).from(votacoes),
    db.select({ value: count() }).from(sorteiosParticipantes),
  ]);

  const stats = {
    eventos: Number(encontrosRes[0]?.value || 0),
    leitoras: Number(colabsRes[0]?.value || 0) - Number(inativasRes[0]?.value || 0),
    inativas: Number(inativasRes[0]?.value || 0),
    empreendedoras: Number(empreendedorasRes[0]?.value || 0),
    livroDoMes: Number(livroDoMesRes[0]?.value || 0),
    escritoras: Number(escritorasRes[0]?.value || 0),
    solicitacoesPendentes: Number(solicitacoesPendentesRes[0]?.value || 0),
    dicas: Number(dicasRes[0]?.value || 0),
    votacoes: Number(votacoesRes[0]?.value || 0),
    sorteios: Number(sorteiosRes[0]?.value || 0),
  };

  const dashboardCards = [
    {
      label: 'Livros do Mês',
      value: stats.livroDoMes,
      accent: 'border-l-[#2E6F73]',
      icon: Book,
      href: '/admin/livros-do-mes',
      desc: 'Acervo e Timeline',
    },
    {
      label: 'A gente falou na roda',
      value: stats.dicas,
      accent: 'border-l-[#86C7C6]',
      icon: MessageSquare,
      href: '/admin/a-gente-falou-na-roda',
      desc: 'Blog literário do clube',
    },
    {
      label: 'O livro deste mês será:',
      value: stats.votacoes,
      accent: 'border-l-[#122D34]',
      icon: Vote,
      href: '/admin/o-livro-deste-mes-sera',
      desc: 'Votos na urna atual',
    },
    {
      label: 'Eu vou ganhar',
      value: stats.sorteios,
      accent: 'border-l-[#2E6F73]',
      icon: Gift,
      href: '/admin/eu-vou-ganhar',
      desc: 'Sorteios e prêmios',
    },
    {
      label: 'Eventos',
      value: stats.eventos,
      accent: 'border-l-[#86C7C6]',
      icon: Calendar,
      href: '/admin/eventos',
      desc: 'Encontros e RSVPs',
    },
    {
      label: 'Leitoras & WhatsApp',
      value: stats.leitoras,
      accent: 'border-l-[#122D34]',
      icon: Users,
      href: '/admin/colaboradores',
      desc: `Acessos ativos · ${stats.inativas} inativas`,
    },
    {
      label: 'Solicitações Pendentes',
      value: stats.solicitacoesPendentes,
      accent: 'border-l-amber-500',
      icon: Sparkles,
      href: '/admin/solicitacoes',
      desc: 'Aguardando aprovação',
    },
    {
      label: 'Empreendedoras',
      value: stats.empreendedoras,
      accent: 'border-l-[#86C7C6]',
      icon: Briefcase,
      href: '/admin/empreendedoras',
      desc: 'Vitrine de negócios',
    },
    {
      label: 'Escritoras',
      value: stats.escritoras,
      accent: 'border-l-[#2E6F73]',
      icon: PenTool,
      href: '/admin/escritoras',
      desc: 'Autoras catalogadas',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-16">
      <header className="bg-white rounded-[2rem] border-2 border-[#D5EFED] p-8 md:p-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D5EFED] text-[#2E6F73] mb-4">
            <Sparkles size={13} />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.25em]">
              Painel Clube das Leitoras
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#122D34] leading-none">
            Olá, <span className="text-[#2E6F73]">Curadoria.</span>
          </h1>
          <p className="text-sm text-[#122D34]/70 mt-2 font-medium">
            Tudo atualizado com a nova fase Aqua Splash, Páginas Literárias e sincronização do WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/colaboradores"
            className="px-4 py-2.5 rounded-full bg-[#2E6F73] text-white text-[11px] font-bold uppercase tracking-wider hover:bg-[#122D34] transition-colors"
          >
            Sincronizar WhatsApp
          </Link>
          <Link
            href="/admin/colaboradores#inativas"
            className="px-4 py-2.5 rounded-full bg-[#F2FAF9] border border-[#D5EFED] text-[#2E6F73] text-[11px] font-bold uppercase tracking-wider hover:bg-[#D5EFED] transition-colors"
          >
            Ver contas inativas
          </Link>
          <Link
            href="/paginas-literarias"
            target="_blank"
            className="px-4 py-2.5 rounded-full bg-[#F2FAF9] border border-[#D5EFED] text-[#2E6F73] text-[11px] font-bold uppercase tracking-wider hover:bg-[#D5EFED] transition-colors inline-flex items-center gap-1.5"
          >
            <Leaf size={13} /> Páginas Literárias
          </Link>
          <a
            href="https://umapenca.com/clubedasleitoras/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-full bg-[#F7F1E6] text-[#2E6F73] text-[11px] font-bold uppercase tracking-wider hover:bg-[#D5EFED] transition-colors inline-flex items-center gap-1.5"
          >
            Loja Umapenca <ExternalLink size={12} />
          </a>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {dashboardCards.map((c) => (
          <Link key={c.label} href={c.href} className="group">
            <div
              className={`h-full bg-white rounded-3xl p-7 border-2 border-[#D5EFED] border-l-[6px] ${c.accent} hover:shadow-lg hover:border-[#86C7C6] transition-all duration-200 hover:-translate-y-1`}
            >
              <div className="flex justify-between items-start mb-5">
                <div className="space-y-1">
                  <p className="text-[11px] font-extrabold text-[#122D34] uppercase tracking-[0.18em]">
                    {c.label}
                  </p>
                  <p className="text-xs font-medium text-[#2E6F73]">{c.desc}</p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-[#F2FAF9] flex items-center justify-center text-[#2E6F73] group-hover:bg-[#D5EFED] transition-colors">
                  <c.icon size={18} />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-4xl font-extrabold tracking-tight text-[#122D34]">
                  {c.value}
                </span>
                <ArrowRight
                  size={16}
                  className="text-[#2E6F73] opacity-40 group-hover:opacity-100 group-hover:translate-x-1 transition-all"
                />
              </div>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}