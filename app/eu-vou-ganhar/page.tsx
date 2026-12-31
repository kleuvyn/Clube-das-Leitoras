"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Gift, Loader2, PartyPopper, RotateCcw, Shuffle, Trophy } from "lucide-react";
import { toast } from "sonner";
import { normalizeDateValue, getCurrentMonthReference } from '@/lib/utils';
import { AquaHeader } from '@/components/AquaHeader';

type SorteioHistorico = {
  id?: string;
  nome: string;
  premio: string;
  dataSorteio?: string;
  fotoUrl?: string | null;
  foto_url?: string | null;
};

type Premio = {
  id?: string;
  premio: string;
  fotoUrl?: string | null;
};

type Participante = {
  id?: string;
  nome: string;
};

const corDestaque = "#B06543";
const corFundo = "#FAFAF5";
const corTexto = "#4A443F";
const verdeMusgo = "#4F5E46";

export default function SorteiosPage() {
  const [mesBase, setMesBase] = useState(getCurrentMonthReference());
  const [nome, setNome] = useState("");
  const [premios, setPremios] = useState<Premio[]>([]);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [historico, setHistorico] = useState<SorteioHistorico[]>([]);
  const [urnaAberta, setUrnaAberta] = useState(true);
  const [sorteando, setSorteando] = useState(false);
  const [nomeAnimado, setNomeAnimado] = useState<string | null>(null);
  const [vencedora, setVencedora] = useState<string | null>(null);
  const [premioAtual, setPremioAtual] = useState<string | null>(null);
  const [premioAtualFotoUrl, setPremioAtualFotoUrl] = useState<string | null>(null);
  const [sorteioFotoUrl, setSorteioFotoUrl] = useState('');
  const [sorteioZoomAberto, setSorteioZoomAberto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const carregarDados = async () => {
    try {
      const res = await fetch("/api/sorteios", { cache: "no-store" });
      const data = await res.json();
      setIsAdmin(Boolean(data.isAdmin));
      if (data.participantes) setParticipantes(data.participantes);
      if (data.historico) setHistorico(data.historico);
      if (data.urnaAberta !== undefined) setUrnaAberta(data.urnaAberta);
      if (data.activeMesBase) setMesBase(data.activeMesBase);
      if (data.premios) {
        setPremios(data.premios.map((item: any) => ({
          id: item.id,
          premio: item.premio,
          fotoUrl: item.fotoUrl ?? item.foto_url ?? null,
        })));
      }
      if (data.sorteioFotoUrl ?? data.sorteio_foto_url) {
        setSorteioFotoUrl(data.sorteioFotoUrl ?? data.sorteio_foto_url ?? '');
      }
    } catch (err) {
      console.error(err);
      toast.error("Erro ao carregar dados dos sorteios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarDados();
  }, []);

  const totalParticipantes = useMemo(() => participantes.length, [participantes]);

  async function adicionarParticipante(event: FormEvent) {
    event.preventDefault();
    const limpo = nome.trim().replace(/\s+/g, " ");

    if (!limpo) {
      toast.error("Digite um nome para participar.");
      return;
    }

    if (!urnaAberta) {
      toast.error("A urna está fechada e não recebe novos nomes no momento.");
      return;
    }

    try {
      const res = await fetch("/api/sorteios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addParticipante", payload: { nome: limpo, mesBase } }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || 'Erro ao salvar participante na urna.');
      }

      setNome("");
      setParticipantes((prev) => [{ id: data.id, nome: limpo }, ...prev]);
      window.dispatchEvent(new Event('missoes:atualizadas'));
      toast.success("Adicionada à urna com sucesso!");
      carregarDados();
    } catch (err: any) {
      toast.error(err?.message || "Erro ao salvar participante na urna.");
      await carregarDados();
    }
  }

  function sortearIndice(total: number) {
    const array = new Uint32Array(1);
    crypto.getRandomValues(array);
    return array[0] % total;
  }

  async function iniciarSorteio() {
    if (participantes.length === 0 || sorteando) {
      toast.error('A urna está vazia. Adicione participantes primeiro.');
      return;
    }

    setSorteando(true);
    setVencedora(null);
    setPremioAtual(null);

    const duracaoMs = 2400;
    const intervaloMs = 100;
    const fim = Date.now() + duracaoMs;
    const premiosDoMes = premios.length > 0 ? premios : [{ id: undefined, premio: 'Um presente especial', fotoUrl: null }];

    const ticker = window.setInterval(async () => {
      const i = sortearIndice(participantes.length);
      setNomeAnimado(participantes[i].nome);

      if (Date.now() >= fim) {
        window.clearInterval(ticker);

        const indiceFinal = sortearIndice(participantes.length);
        const premioFinal = premiosDoMes[0];
        const vencedoraFinal = participantes[indiceFinal];

        setNomeAnimado(null);
        setVencedora(vencedoraFinal.nome);
        setPremioAtual(premioFinal.premio);
        setPremioAtualFotoUrl(premioFinal.fotoUrl || null);
        setSorteando(false);

        try {
          await fetch('/api/sorteios', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'salvarHistorico',
              payload: {
                nome: vencedoraFinal.nome,
                premio: premioFinal.premio,
                premioId: premioFinal.id,
                fotoUrl: premioFinal.fotoUrl,
                mesBase,
                id: vencedoraFinal.id,
              },
            }),
          });
          toast.success(`Parabéns, ${vencedoraFinal.nome}! Uma nova página se inicia.`);
          carregarDados();
        } catch {
          toast.error('Erro ao registrar o sorteio.');
        }
      }
    }, intervaloMs);
  }

  function resetarResultado() {
    setVencedora(null);
    setPremioAtual(null);
    setPremioAtualFotoUrl(null);
    setNomeAnimado(null);
  }

  const premioPreview = premioAtual ?? (premios.length > 0 ? premios[0].premio : "Em breve novos presentes!");
  const premioPreviewFotoUrl = premioAtualFotoUrl ?? (premios.length > 0 ? premios[0].fotoUrl : null);

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden overflow-x-hidden"
      style={{
        backgroundColor: '#F2FAF9',
        color: '#122D34',
      }}
    >
      <AquaHeader
        eyebrow="MIMO MENSAL · CLUBE DAS LEITORAS"
        badge="Sorteio Transparente"
        title="Eu vou"
        highlight="ganhar"
        description="Todo mês sorteamos um presente para quem compartilha essa travessia literária com a gente."
        meta="Nome na urna · novo ciclo a cada mês"
      />

      <div className="w-full px-5 md:px-10 lg:px-14 relative z-10 mb-10">
        <div className="grid gap-6 min-w-0 sm:grid-cols-2 lg:grid-cols-3 items-stretch">
          {premios.length === 0 ? (
            <div className="col-span-full bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 flex flex-col sm:flex-row items-center gap-6 shadow-xs">
              <div className="w-28 h-28 rounded-2xl overflow-hidden bg-[#E2F3F1] border border-[#2E6F73]/15 shrink-0 flex items-center justify-center">
                {premioPreviewFotoUrl ? (
                  <img src={premioPreviewFotoUrl} alt={premioAtual ?? premioPreview} className="w-full h-full object-cover" />
                ) : (
                  <Gift size={32} className="text-[#2E6F73]/50" />
                )}
              </div>
              <div className="text-center sm:text-left space-y-1.5">
                <span className="inline-block px-3 py-1 rounded-full bg-[#D5EFED] text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                  Mimo do mês
                </span>
                <h2 className="text-xl font-extrabold text-[#122D34]">{premioAtual ?? premioPreview}</h2>
                <p className="text-sm text-[#122D34]/70">
                  Em breve os prêmios disponíveis serão revelados aqui.
                </p>
              </div>
            </div>
          ) : (
            premios.map((premio, index) => (
              <div
                key={`${premio.id ?? premio.premio}-${index}`}
                className="bg-white rounded-3xl border border-[#2E6F73]/15 p-5 flex items-center gap-4 shadow-xs hover:shadow-[0_12px_30px_rgba(46,111,115,0.08)] transition-all"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#E2F3F1] border border-[#2E6F73]/15 shrink-0 flex items-center justify-center">
                  {premio.fotoUrl ? (
                    <img src={premio.fotoUrl} alt={premio.premio} className="w-full h-full object-cover" />
                  ) : (
                    <Gift size={26} className="text-[#2E6F73]/50" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                    Mimo {String(index + 1).padStart(2, '0')}
                  </span>
                  <h2 className="text-base font-extrabold text-[#122D34] leading-snug line-clamp-2">
                    {premio.premio}
                  </h2>
                  <p className="text-xs text-[#122D34]/65 line-clamp-2">
                    Presente especial para quem compartilha essa leitura.
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <main className="w-full px-5 md:px-10 lg:px-14 grid lg:grid-cols-12 gap-10 items-start relative z-10 min-w-0">
        <section className="lg:col-span-7 space-y-10 min-w-0">
          <div className="relative group">
            <div className="bg-white border border-[#2E6F73]/15 rounded-3xl p-6 md:p-8 shadow-[0_14px_34px_rgba(46,111,115,0.06)] relative z-10">
              <h2 className="text-[10px] font-bold uppercase tracking-[0.26em] mb-5 text-[#2E6F73]">
                A Urna
              </h2>

              <ul className="mb-6 space-y-2 text-sm leading-relaxed text-[#122D34]/85">
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="h-2 w-2 min-w-2 rounded-full mt-2 bg-[#86C7C6]"></span>
                  <span className="min-w-0 break-words whitespace-normal">
                    Coloque <strong className="font-extrabold uppercase tracking-[0.14em] text-[#2E6F73]">NOME E SOBRENOME</strong> na urna de participação.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 min-w-0">
                  <span className="h-2 w-2 min-w-2 rounded-full mt-2 bg-[#86C7C6]"></span>
                  <span className="min-w-0 break-words whitespace-normal">Será permitido apenas um nome por cadastro.</span>
                </li>
              </ul>

              <form onSubmit={adicionarParticipante} className="flex flex-col sm:flex-row gap-3 mb-8">
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder={urnaAberta ? "Nome completo..." : "Urna fechada para novos nomes"}
                  className="flex-1 rounded-full border border-[#2E6F73]/20 px-5 py-3 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                  aria-label="Digite seu nome"
                  disabled={!urnaAberta}
                />
                <button
                  type="submit"
                  disabled={!urnaAberta}
                  className="rounded-full px-7 py-3 bg-[#2E6F73] hover:bg-[#122D34] text-white font-bold uppercase tracking-[0.2em] text-[10px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Depositar Nome
                </button>
              </form>


              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#122D34]/10 pb-3 mb-5">
                <div>
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#122D34]">
                    Nomes Confirmados
                  </h3>
                  <p className="text-[11px] font-medium text-[#2E6F73] mt-0.5">
                    {urnaAberta ? 'Urna aberta para novos nomes' : 'Urna fechada: não recebe mais nomes'}
                  </p>
                </div>
                <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[#D5EFED] text-[#2E6F73]">
                  {loading ? "..." : totalParticipantes} {totalParticipantes === 1 ? "nome" : "nomes"}
                </span>
              </div>

              <div className="max-h-80 overflow-y-auto pr-2">
                {loading ? (
                  <div className="flex justify-center flex-col items-center py-10 opacity-50">
                    <Loader2 size={24} className="animate-spin mb-3 text-[#2E6F73]" />
                    <p className="text-sm">Abrindo a lista de participantes...</p>
                  </div>
                ) : participantes.length === 0 ? (
                  <p className="text-sm opacity-55 text-center py-10">A urna aguarda a primeira participante...</p>
                ) : (
                  <ul className="grid sm:grid-cols-2 gap-2.5">
                    {participantes.map((p, index) => (
                      <li
                        key={p.id ?? `${p.nome}-${index}`}
                        className="flex items-center gap-2.5 min-w-0 py-2.5 px-4 border border-[#2E6F73]/12 rounded-2xl bg-[#F2FAF9]"
                      >
                        <span className="text-[10px] font-bold text-[#2E6F73]">{String(index + 1).padStart(2, '0')}</span>
                        <span className="text-sm font-bold text-[#122D34] truncate min-w-0">{p.nome}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-6 min-w-0">
          <div className="bg-[#86C7C6]/35 border border-[#2E6F73]/20 rounded-3xl p-6 md:p-8 text-center space-y-5">
            <div className="rounded-2xl border border-[#2E6F73]/15 bg-white p-6 w-full min-h-40 flex flex-col items-center justify-center text-center gap-3">
              {sorteando ? (
                <>
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73] animate-pulse">
                    Sorteando...
                  </span>
                  <p className="text-2xl md:text-3xl font-extrabold text-[#122D34]">
                    {nomeAnimado || '...'}
                  </p>
                </>
              ) : vencedora ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D5EFED] text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    <PartyPopper size={13} /> Ganhadora Revelada!
                  </span>
                  <p className="text-2xl md:text-3xl font-extrabold text-[#122D34]">
                    {vencedora}
                  </p>
                  {premioAtual && (
                    <p className="text-sm font-bold text-[#2E6F73]">
                      Prêmio: {premioAtual}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <Gift size={26} className="text-[#2E6F73]/60" />
                  <p className="text-sm font-medium text-[#2E6F73] leading-relaxed">
                    O momento aguarda revelação.
                  </p>
                </>
              )}
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={iniciarSorteio}
                  disabled={sorteando || participantes.length === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-6 py-3 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Shuffle size={14} />
                  {sorteando ? 'Sorteando...' : 'Sortear Agora'}
                </button>
                {vencedora && (
                  <button
                    type="button"
                    onClick={resetarResultado}
                    className="inline-flex items-center gap-2 rounded-full bg-white border border-[#2E6F73]/20 text-[#122D34] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#D5EFED] transition-colors"
                  >
                    <RotateCcw size={14} /> Novo Sorteio
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <div className="bg-white border border-[#2E6F73]/15 rounded-3xl p-6 md:p-8 shadow-sm">
              <div className="mb-5 border-b border-[#122D34]/10 pb-3 flex items-center justify-between">
                <h2 className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#2E6F73]">
                  Últimas Ganhadoras
                </h2>
                <Trophy size={15} className="text-[#2E6F73]" />
              </div>

              {loading ? (
                <p className="text-sm opacity-50 text-center py-4">Puxando dos registros...</p>
              ) : historico.length === 0 ? (
                <p className="text-sm opacity-60 py-2 text-center">Sem ganhadoras registradas ainda.</p>
              ) : (
                <ul className="space-y-3 max-h-64 overflow-y-auto pr-2">
                  {historico.map((item, idx) => (
                    <li
                      key={`${item.id}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F2FAF9] border border-[#2E6F73]/12"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#122D34] truncate">{item.nome}</p>
                        <p className="text-xs font-medium text-[#2E6F73] truncate">{item.premio}</p>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#122D34]/50 shrink-0">
                        {item.dataSorteio
                          ? normalizeDateValue(item.dataSorteio).toLocaleDateString("pt-BR", {
                              month: "short",
                              year: "numeric",
                            })
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
