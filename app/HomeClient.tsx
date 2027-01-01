"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  MapPin, Instagram, ArrowRight, BookOpen, ArrowUpRight, Quote, MessageCircle
} from 'lucide-react';
import { Button } from "@/components/ui/button";

interface LivroAtual {
  titulo: string;
  autor: string;
  mes: string;
  capa: string;
  descricao_curta: string;
}

const ANO_FUNDACAO = 2025;
const ROMANOS = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV'];

export default function HomeJornalClubeLeitoras() {
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const [livroDoMes, setLivroDoMes] = useState<LivroAtual | null>(null);
  const [coverError, setCoverError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [curadoriaMemoria, setCuradoriaMemoria] = useState<{ mes: string; livro: string; autor: string }[]>([]);

  const anoAtual = new Date().getFullYear();
  const anoRomano = ROMANOS[anoAtual - ANO_FUNDACAO] ?? `${anoAtual - ANO_FUNDACAO + 1}`;

  const fotosEncontros = ["/1.jpeg", "/2.jpeg", "/3.jpg", "/4.jpeg", "/5.jpeg", "/6.jpeg", "/7.jpg", "/8.jpg", "/9.jpg", "/10.jpg", "/11.jpeg", "/12.jpg", "/13.jpeg", "/14.jpeg", "/15.jpeg", "/16.jpeg", "/17.jpeg", "/18.jpeg", "/19.jpeg", "/20.jpeg", "/21.jpeg", "/22.jpeg", "/23.jpeg"];

  const anoCuradoria = anoAtual - 1;

  useEffect(() => {
    setCoverError(false);
  }, [livroDoMes?.capa]);

  useEffect(() => {
    async function buscarMemoria() {
      try {
        const res = await fetch(`/api/livro-do-mes?ano=${anoAtual - 1}&summary=1&limit=20`);
        const result = await res.json();
        // A API agora retorna { data: [...] } quando há paginação (?limit=20)
        const data = Array.isArray(result) ? result : result.data;
        
        if (Array.isArray(data) && data.length > 0) {
          setCuradoriaMemoria(data.map((l: any) => ({
            mes: l.mes || '',
            livro: l.livro || '',
            autor: l.autora || '',
          })));
        }
      } catch (err) {
        console.error("Erro ao carregar memória:", err);
      }
    }
    buscarMemoria();
  }, []);

  const MESES_PT = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];

  function normalizeMonth(value: unknown) {
    return String(value || '').trim().toLowerCase();
  }

  useEffect(() => {
    async function buscarLivroAtual() {
      try {
        const res = await fetch(`/api/livro-do-mes?ano=${new Date().getFullYear()}&summary=1&limit=20`);
        const result = await res.json();
        // A API agora retorna { data: [...] } quando há paginação (?limit=20)
        const data = Array.isArray(result) ? result : result.data;
        
        if (Array.isArray(data) && data.length > 0) {
          const mesAtual = new Date().getMonth() + 1;
          const mesAtualNome = normalizeMonth(MESES_PT[mesAtual - 1]);

          const monthMatch = data.find((item: any) => {
            const num = typeof item.num === 'number' ? item.num : Number(item.num);
            const mes = normalizeMonth(item.mes);
            return num === mesAtual || mes === mesAtualNome;
          });

          const fallbackCandidates = data
            .slice()
            .filter((item: any) => String(item.foto || '').trim())
            .sort((a: any, b: any) => {
              const ana = typeof a.ano === 'number' ? a.ano : Number(a.ano);
              const bna = typeof b.ano === 'number' ? b.ano : Number(b.ano);
              if (ana !== bna) return bna - ana;
              const anum = typeof a.num === 'number' ? a.num : Number(a.num);
              const bnum = typeof b.num === 'number' ? b.num : Number(b.num);
              return (bnum || 0) - (anum || 0);
            });

          const chosen = monthMatch || fallbackCandidates[0] || data[0];

          setLivroDoMes({
            titulo: chosen.livro || '',
            autor: chosen.autora || '',
            mes: chosen.mes || '',
            capa: chosen.foto || '',
            descricao_curta: chosen.sinopse || '',
          });
        }
      } catch (err) {
        console.error("Erro ao carregar livro:", err);
      } finally {
        setLoading(false);
      }
    }
    buscarLivroAtual();

    const intervalo = setInterval(() => {
      setIndiceAtivo((prev) => (prev + 1) % fotosEncontros.length);
    }, 4500);
    return () => clearInterval(intervalo);
  }, []);

  return (
    <div
      className="min-h-screen font-inter pb-12 pt-2 relative overflow-hidden"
      style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}
    >
      {/* ONDAS CLARAS NO FUNDO (PRAIA / MAR) */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        viewBox="0 0 1440 2400"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M-120 340 C200 210 420 460 740 330 C1040 210 1260 440 1560 280 L1560 540 C1240 700 1020 460 720 580 C400 710 180 460 -120 600 Z"
          fill="#E2F3F1"
        />
        <path
          d="M-120 960 C180 820 440 1080 760 940 C1060 810 1280 1060 1560 910 L1560 1180 C1260 1330 1040 1080 740 1210 C420 1340 180 1090 -120 1240 Z"
          fill="#EBF7F6"
        />
        <path
          d="M-120 1640 C220 1500 460 1760 780 1620 C1080 1490 1300 1740 1560 1590 L1560 1860 C1280 2010 1050 1760 750 1890 C440 2020 200 1770 -120 1920 Z"
          fill="#E2F3F1"
        />
        <g fill="none" stroke="#86C7C6" strokeWidth="2" strokeLinecap="round" opacity="0.35">
          <path d="M-120 410 C200 280 420 530 740 400 C1040 280 1260 510 1560 350" />
          <path d="M-120 1030 C180 890 440 1150 760 1010 C1060 880 1280 1130 1560 980" />
          <path d="M-120 1710 C220 1570 460 1830 780 1690 C1080 1560 1300 1810 1560 1660" />
        </g>
      </svg>

      {/* HEADER EDITORIAL AQUA SPLASH + POP GEOMÉTRICO / SUÍÇO */}
      <header className="w-full px-5 md:px-10 lg:px-14 pt-6 pb-12 md:pt-8 md:pb-14 mb-10 relative z-10 bg-[#86C7C6] overflow-hidden">
        {/* Formas Neo-Memphis suaves remetendo a sol, ondas e arcos de praia */}
        <div className="pointer-events-none absolute -top-12 right-8 md:right-20 w-36 h-36 md:w-52 md:h-52 rounded-full bg-[#D5EFED]/70" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 w-24 h-16 rounded-t-full bg-[#F7F1E6]/65 hidden md:block" />
        <div className="pointer-events-none absolute bottom-8 left-6 w-16 h-6 rounded-full bg-white/35 hidden md:block" />
        <svg
          className="pointer-events-none absolute bottom-0 left-0 w-full h-8 md:h-11"
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,26 C240,62 480,0 720,30 C960,60 1200,4 1440,34 L1440,60 L0,60 Z"
            fill="#F2FAF9"
          />
        </svg>

        <div className="relative z-10">
          <div className="flex flex-wrap justify-between items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] mb-6 text-[#122D34]/80 border-b border-[#122D34]/15 pb-3">
            <span>BRASÍLIA · DF</span>
            <span className="px-3.5 py-1 rounded-full bg-white/80 text-[#122D34] tracking-[0.24em]">
              Informativo Mensal de Afeto
            </span>
            <span>Ano {anoRomano} • {anoAtual}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-6">
            <div className="lg:col-span-8">
              <h1 className="text-4xl sm:text-5xl lg:text-[68px] font-extrabold uppercase leading-[0.9] tracking-[-0.045em] text-[#122D34]">
                <span className="text-[#C88196]">Clube das</span>
                <span className="block text-white mt-1.5">Leitoras</span>
              </h1>
            </div>

            {/* Cartão estilo Pantone Aqua Splash / Design Suíço */}
            <div className="lg:col-span-4">
              <div className="bg-white rounded-2xl p-5 shadow-[0_14px_32px_rgba(18,45,52,0.09)] border border-[#122D34]/10">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                    Desde 2025
                  </span>
                  <span className="w-4 h-4 rounded-full bg-[#86C7C6] inline-block" />
                </div>
                <div className="relative mb-3">
                  <Quote className="w-4 h-4 text-[#86C7C6] mb-1.5" />
                  <p className="text-xs md:text-sm leading-snug font-medium text-[#122D34]">
                    &ldquo;Um clube que nasceu do desejo de não ler sozinha. Aqui, a última página é apenas o convite para um café e uma boa conversa.&rdquo;
                  </p>
                </div>
                <p className="text-[9px] uppercase tracking-[0.16em] font-bold text-[#2E6F73] pt-2.5 border-t border-[#122D34]/10">
                  Transformando leituras solitárias em laços reais em Brasília.
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-12 relative z-10">
        {/* SEÇÃO 1: LIVRO DO MÊS (Design Suíço + Pop Geométrico) */}
        <section className="group bg-white rounded-3xl p-6 md:p-8 lg:p-10 border border-[#2E6F73]/15 shadow-[0_14px_40px_rgba(46,111,115,0.07)] relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#D5EFED]/60" />
          <div className="pointer-events-none absolute bottom-5 left-1/3 w-12 h-5 rounded-full bg-[#F7F1E6] hidden md:block" />

          {!loading && livroDoMes && livroDoMes.titulo ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10">
              <div className="lg:col-span-4 flex justify-center">
                <div className="relative p-3.5 bg-[#E2F3F1] rounded-2xl w-full max-w-[16rem]">
                  <div className="aspect-3/4 relative overflow-hidden rounded-xl shadow-[0_12px_28px_rgba(18,45,52,0.12)] bg-white">
                    {(() => {
                      const coverSrc = String(livroDoMes.capa || '').trim();
                      const src = !coverError && coverSrc ? coverSrc : '/baixoparaiso.png';
                      const isLocalPublic = src.startsWith('/') && !src.startsWith('//');
                      const isDataUri = src.toLowerCase().startsWith('data:');

                      return isLocalPublic && !isDataUri ? (
                        <Image
                          src={src}
                          alt={livroDoMes.titulo || 'Capa do livro do mês'}
                          fill
                          className="object-cover"
                          onError={() => {
                            if (src !== '/baixoparaiso.png') setCoverError(true);
                          }}
                          unoptimized
                        />
                      ) : (
                        <img
                          src={src}
                          alt={livroDoMes.titulo || 'Capa do livro do mês'}
                          referrerPolicy="no-referrer"
                          onError={() => setCoverError(true)}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-bold text-[10px] uppercase tracking-[0.22em] px-3.5 py-1.5 rounded-full bg-[#86C7C6] text-[#122D34]">
                    Leitura em Foco · {livroDoMes.mes}
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F7F1E6] border border-[#2E6F73]/25" />
                </div>

                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-[-0.035em] leading-[0.98]">
                  <span className="text-[#122D34]">{livroDoMes.titulo?.split(' ')[0]}</span>{' '}
                  <span className="text-[#2E6F73] block sm:inline">
                    {livroDoMes.titulo?.split(' ').slice(1).join(' ')}
                  </span>
                </h2>

                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                  Por {livroDoMes.autor}
                </p>

                <p className="text-sm md:text-base leading-relaxed text-[#122D34]/85 max-w-3xl line-clamp-5">
                  {livroDoMes.descricao_curta}
                </p>

                <div className="pt-1">
                  <a
                    href="/livros-do-mes"
                    className="inline-flex items-center gap-3 rounded-full bg-[#122D34] text-white px-6 py-3 font-bold text-[10px] uppercase tracking-[0.22em] hover:bg-[#2E6F73] transition-colors"
                  >
                    Jornada de Leitura <ArrowRight size={14} />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm font-medium opacity-50 text-[#122D34]">
              {loading ? "Sintonizando a próxima história..." : "Aguardando o livro do mês..."}
            </div>
          )}
        </section>

        {/* SEÇÃO 2: MANIFESTO COMPLETO (DIAGRAMAÇÃO EDITORIAL EM CAPÍTULOS, TEXTO 100% PRESERVADO) */}
        <section className="relative overflow-hidden rounded-3xl bg-[#F7F1E6]/75 border border-[#2E6F73]/15 p-6 md:p-8 lg:p-10 space-y-8">
          {/* Cabeçalho do Manifesto */}
          <div className="border-b border-[#122D34]/12 pb-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] inline-block px-3.5 py-1.5 rounded-full bg-[#D5EFED] text-[#2E6F73]">
                Manifesto
              </span>
              <span className="h-2 w-8 rounded-full bg-[#86C7C6]" />
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl leading-[0.98] tracking-[-0.035em] font-extrabold text-[#122D34] max-w-3xl">
              Onde a última página é o <span className="text-[#2E6F73]">começo.</span>
            </h2>
          </div>

          {/* Bloco 1: Origem + Galeria de Fotos */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 text-sm md:text-[15px] leading-relaxed space-y-4 text-[#122D34]/90">
              <p className="first-letter:text-5xl first-letter:font-extrabold first-letter:mr-2.5 first-letter:float-left first-letter:leading-none first-letter:text-[#2E6F73]">
                O Clube nasceu de um gesto simples: terminar um livro e perceber que o silêncio não bastava.
              </p>

              <p>Fechar a última página e seguir sozinha já não fazia sentido. Porque um livro não termina quando acaba — ele começa quando é partilhado.</p>

              <p>Foi assim que tudo começou. No dia 1º de janeiro de 2025, com a vontade de dividir leituras, ideias e inquietações. Comecei falando de livros nos stories, quase como quem lança perguntas ao vento.</p>

              <p>E o vento respondeu. Vieram mensagens, convites, incentivos:</p>

              <div className="pt-1 max-w-sm">
                <div className="bg-white border border-[#86C7C6] px-4 py-3.5 rounded-2xl rounded-bl-sm shadow-[0_8px_20px_rgba(46,111,115,0.08)] font-bold text-[#2E6F73] text-base flex items-start gap-2.5">
                  <MessageCircle className="w-5 h-5 mt-0.5 text-[#86C7C6] shrink-0" />
                  “Cria um clube, Gabi.”
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative bg-[#86C7C6] p-4 pb-5 rounded-3xl shadow-[0_14px_34px_rgba(46,111,115,0.12)] overflow-hidden max-w-[18rem] mx-auto">
                <div className="pointer-events-none absolute -top-5 -left-5 w-16 h-16 rounded-full bg-white/30" />
                <div className="aspect-4/5 overflow-hidden relative bg-[#E2F3F1] rounded-t-full rounded-b-xl border-4 border-white">
                  {fotosEncontros.map((url, index) => (
                    <img
                      key={url}
                      src={url}
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${index === indiceAtivo ? 'opacity-100' : 'opacity-0'}`}
                      alt="Encontro"
                    />
                  ))}
                </div>
                <p className="mt-4 text-center text-[11px] font-bold uppercase tracking-[0.2em] text-[#122D34]">
                  Nossa história em fotos.
                </p>
              </div>
            </div>
          </div>

          {/* Bloco 2: Crescimento + Pergunta Central em Destaque */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center border-y border-[#122D34]/12 py-7">
            <div className="lg:col-span-7 text-sm md:text-[15px] leading-relaxed space-y-4 text-[#122D34]/90">
              <p>Mas um clube não nasce pronto. Ele precisa ser imaginado, sonhado, pensado. Foram cinco meses refletindo sobre como seria esse espaço. E quando finalmente nasceu, nasceu do jeito mais bonito possível: organicamente.</p>

              <p>Mês após mês, fomos construindo algo maior do que a soma das páginas que lemos. Houve partilhas. Risadas. Histórias que nos acolheram. Outras que nos inquietaram. Criamos rodas temáticas, rodas de conversa simples, com objetivos igualmente simples — resgatar a leitura e criar laços.</p>
            </div>

            <div className="lg:col-span-5">
              <div className="py-6 px-6 rounded-2xl bg-[#D5EFED] border border-[#2E6F73]/20 font-bold text-lg md:text-xl text-[#122D34] leading-snug relative overflow-hidden">
                <div className="pointer-events-none absolute -bottom-6 -right-6 w-20 h-20 rounded-full bg-[#86C7C6]/45" />
                <span className="relative z-10 block">
                  “Porque existe uma pergunta silenciosa na vida adulta: <br className="hidden md:block" /> como fazer novas amizades?”
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 3: Conexões & Novo Ciclo em Duas Colunas Suíças */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 text-sm md:text-[15px] leading-relaxed text-[#122D34]/90">
            <div className="space-y-4">
              <p>Não é tão fácil quanto chegar numa cafeteria e perguntar: “Quer ser minha amiga?”. As amizades surgem de encontros improváveis, de interesses comuns, de caminhos que se cruzam. E os livros têm um poder raro: eles criam esses caminhos.</p>

              <p className="font-bold text-[#2E6F73] text-base md:text-lg leading-snug">
                Cada leitura abre uma conversa. Cada conversa abre uma conexão. Cada conexão abre um vínculo.
              </p>
            </div>

            <div className="space-y-4">
              <p>Em 2025, aprendemos algo essencial: unir é sempre melhor do que caminhar só. Agora seguimos para 2026, o segundo ano deste clube. Um novo ciclo.</p>

              <p>Mais leituras. Mais encontros. Mais pensamentos. Alguns livros irão nos acolher. Outros irão nos desafiar. Como sempre acontece com as histórias que realmente importam.</p>
            </div>
          </div>

          {/* Bloco 4: Os 4 Pilares + Fechamento */}
          <div className="space-y-5 pt-1">
            <p className="text-sm md:text-[15px] leading-relaxed text-[#122D34]/90">
              Mas cada página virada traz algo que cresce dentro de nós:
            </p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-[10px] uppercase font-bold tracking-[0.18em] text-[#122D34]">
              <div className="flex items-center gap-2 rounded-xl bg-[#86C7C6]/45 px-4 py-3"><ArrowRight size={13} className="text-[#2E6F73] shrink-0" /> Senso Crítico</div>
              <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 border border-[#2E6F73]/15"><ArrowRight size={13} className="text-[#2E6F73] shrink-0" /> Conexões</div>
              <div className="flex items-center gap-2 rounded-xl bg-white px-4 py-3 border border-[#2E6F73]/15"><ArrowRight size={13} className="text-[#2E6F73] shrink-0" /> Imaginação</div>
              <div className="flex items-center gap-2 rounded-xl bg-[#86C7C6]/45 px-4 py-3"><ArrowRight size={13} className="text-[#2E6F73] shrink-0" /> Consciência</div>
            </div>

            <div className="bg-white rounded-2xl border border-[#2E6F73]/15 p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2 max-w-3xl">
                <p className="text-sm md:text-[15px] leading-relaxed text-[#122D34]/90">
                  Porque quem lê não apenas acumula histórias — expande a forma de ver o mundo.
                </p>
                <p className="font-bold text-lg md:text-xl text-[#2E6F73] leading-snug">
                  Então pode vir, {anoAtual}. O livro deste mês já está escolhido. Novas parcerias estão chegando. E novas histórias também.
                </p>
              </div>

              <a
                href="https://instagram.com/elaeasviagens"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0"
              >
                <Button className="w-full lg:w-auto rounded-full text-white px-7 py-5 h-auto text-[10px] font-bold uppercase tracking-[0.24em] bg-[#2E6F73] hover:bg-[#122D34] transition-all shadow-sm">
                  Quero Participar <ArrowUpRight className="ml-2 w-4 h-4" />
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* SEÇÃO 3: BIBLIOTECA & CURADORIA (GRID SUÍÇO) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 lg:p-10 shadow-[0_14px_40px_rgba(46,111,115,0.05)]">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-2.5">
              <div className="flex items-center gap-2">
                <MapPin size={15} className="text-[#2E6F73]" />
                <h4 className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">Local dos Encontros</h4>
              </div>
              <span className="h-2.5 w-2.5 rounded-full bg-[#86C7C6]" />
            </div>

            <div className="space-y-3">
              <div className="relative h-56 rounded-2xl overflow-hidden bg-[#E2F3F1] shadow-sm">
                <Image src="/biblioteca-nacional-de.jpg" alt="BNB" fill className="object-cover" />
              </div>
              <h5 className="text-xl md:text-2xl font-extrabold tracking-tight text-[#122D34]">
                Biblioteca Nacional de Brasília
              </h5>
              <p className="text-sm text-[#122D34]/70">
                Nosso refúgio oficial onde as conversas ganham vida.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-2.5">
              <div className="flex items-center gap-2">
                <BookOpen size={15} className="text-[#2E6F73]" />
                <h4 className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">Memória {anoAtual - 1}</h4>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#122D34]/45">
                Curadoria
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {curadoriaMemoria.length > 0 ? curadoriaMemoria
                .slice()
                .sort((a, b) => {
                  const meses = [
                    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'
                  ];

                  const getMonthIndex = (mesString: string) => {
                    const normalized = normalizeMonth(mesString);
                    const index = meses.findIndex(m => normalized.includes(m));
                    return index === -1 ? 99 : index;
                  };

                  return getMonthIndex(a.mes) - getMonthIndex(b.mes);
                })
                .map((item, idx) => (
                  <div
                    key={idx}
                    className="group p-3.5 rounded-xl bg-[#F2FAF9] border border-[#2E6F73]/12 hover:bg-[#E2F3F1] transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                        {item.mes}
                      </span>
                      <span className="text-[9px] font-bold text-[#122D34]/35">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <p className="text-sm md:text-base font-bold leading-snug text-[#122D34]">
                      {item.livro}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#122D34]/55 font-bold mt-0.5">
                      {item.autor}
                    </p>
                  </div>
                )) : (
                <p className="text-sm italic opacity-50 text-[#122D34] col-span-2">
                  Os livros de {anoAtual - 1} ainda serão registrados aqui.
                </p>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* FAIXA FINAL PRAIANA */}
      <div className="w-full px-5 md:px-10 lg:px-14 mt-12 relative z-10">
        <div className="w-full px-6 py-6 rounded-3xl bg-[#86C7C6] flex flex-col md:flex-row justify-between items-center gap-4 relative overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -bottom-10 w-32 h-32 rounded-full bg-white/25" />
          <a
            href="https://instagram.com/elaeasviagens"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 text-[#122D34] hover:opacity-75 transition-opacity relative z-10"
          >
            <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center text-[#2E6F73]">
              <Instagram size={17} />
            </span>
            <h4 className="text-lg md:text-xl font-extrabold tracking-tight">@elaeasviagens</h4>
          </a>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#122D34]/80 relative z-10">
            A roda continua aberta.
          </p>
        </div>
      </div>
    </div>
  );
}