'use client';

import { useState, useEffect, useRef } from 'react';
import { Plus, Play, Pause, RotateCcw, ChevronRight, Quote, Timer, Scale, Hand } from 'lucide-react';
import { AquaHeader } from '@/components/AquaHeader';
import { toast } from 'sonner';
import { carregarEncontrosMissao, nomeEncontroMissao, type EncontroMissao } from '@/lib/missoes-encontros-client';

interface Participante {
  id: string;
  nome: string;
  ordem: number;
  falou: boolean;
  tempoUtilizado: number;
  minutosAdicionaisUsados: number;
}

interface ConfirmacaoPendente {
  colaboradoraId: string;
  tipo: string;
  encontroId: string;
  nome: string;
  titulo: string;
}

interface ActiveBook {
  livro: string | null;
  autora: string | null;
  foto: string | null;
  mes: string | null;
  ano: number | null;
}

export default function RodaDeVozes({ activeBook }: { activeBook: ActiveBook | null }) {
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const participantesRef = useRef<Participante[]>([]);
  const [rodaStatus, setRodaStatus] = useState<'ativa' | 'pausada' | 'encerrada'>('ativa');
  const [novoNome, setNovoNome] = useState('');
  const [encontrosMissao, setEncontrosMissao] = useState<EncontroMissao[]>([]);
  const [encontroMissao, setEncontroMissao] = useState('');
  const [podeVincularMissao, setPodeVincularMissao] = useState(false);
  const [falandoId, setFalandoId] = useState<string | null>(null);
  const [falandoAvulso, setFalandoAvulso] = useState<string | null>(null);
  const [nomeMaoLevantada, setNomeMaoLevantada] = useState('');
  const [filaMaoLevantada, setFilaMaoLevantada] = useState<string[]>([]);
  const [tempo, setTempo] = useState(120);
  const [rodando, setRodando] = useState(false);
  const [minutosAdicionais, setMinutosAdicionais] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [erro, setErro] = useState('');
  const [confirmacoes, setConfirmacoes] = useState<ConfirmacaoPendente[]>([]);
  const [ausentes, setAusentes] = useState<{ id: string; nome: string }[]>([]);
  const [registrandoAusencia, setRegistrandoAusencia] = useState<string | null>(null);

  const carregarConfirmacoes = async () => {
    const response = await fetch('/api/roda-vozes/confirmacoes', { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível carregar as confirmações de participação.');
    const data = await response.json();
    setConfirmacoes(data.pendentes);
  };

  useEffect(() => {
    if (isAdmin) carregarConfirmacoes().catch((error) => {
      console.error('[roda] Erro ao carregar confirmações:', error);
      setErro(error.message);
    });
  }, [isAdmin]);

  const confirmarParticipacao = async (item: ConfirmacaoPendente) => {
    try {
      const response = await fetch('/api/roda-vozes/confirmacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ colaboradoraId: item.colaboradoraId, encontro: `${item.tipo}:${item.encontroId}` }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível confirmar a participação.');
      await carregarConfirmacoes();
      toast.success(data.premiado ? 'Participação confirmada e bônus liberado!' : 'Participação confirmada!');
    } catch (error) {
      console.error('[roda] Erro ao confirmar participação:', error);
      toast.error(error instanceof Error ? error.message : 'Não foi possível confirmar a participação.');
    }
  };

  const setParticipantesState = (next: Participante[] | ((prev: Participante[]) => Participante[])) => {
    setParticipantes((prev) => {
      const updated = typeof next === 'function' ? next(prev) : next;
      participantesRef.current = updated;
      return updated;
    });
  };

  const reorderParticipants = (list: Participante[]) => {
    const notSpoken = list.filter((participant) => !participant.falou);
    const spoken = list.filter((participant) => participant.falou);
    return [...notSpoken, ...spoken];
  };

  const marcarComoFalouPorId = (id: string, usedTime: number) => {
    setParticipantesState((prev) => {
      const updated = prev.map((participant) =>
        participant.id === id
          ? {
              ...participant,
              falou: true,
              tempoUtilizado: participant.tempoUtilizado + usedTime,
            }
          : participant,
      );
      return reorderParticipants(updated);
    });
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal }).then(async (response) => {
      if (response.status === 401) return;
      if (!response.ok) throw new Error('Não foi possível verificar seu acesso aos controles da roda.');
      const data = await response.json();
      if (!data.user) throw new Error('Resposta inválida ao verificar seu acesso.');
      setPodeVincularMissao(true);
      setIsAdmin(data.user.role === 'admin');
      setEncontrosMissao(await carregarEncontrosMissao(true));
    }).catch((error) => {
      if (!controller.signal.aborted) {
        console.error('[roda] Erro ao verificar acesso:', error);
        setErro(error instanceof Error ? error.message : 'Não foi possível carregar os dados da roda.');
      }
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setParticipantesState([]);
    setAusentes([]);
    setFalandoId(null);
    setFalandoAvulso(null);
    setFilaMaoLevantada([]);
    setRodando(false);
    setTempo(120);
    setMinutosAdicionais(0);
    if (!encontroMissao) {
      setCarregando(false);
      return;
    }
    const controller = new AbortController();
    void carregarParticipantes(encontroMissao, controller.signal);
    return () => controller.abort();
  }, [encontroMissao]);

  const carregarParticipantes = async (encontro: string, signal: AbortSignal) => {
    try {
      setCarregando(true);
      const res = await fetch(`/api/roda-vozes?encontro=${encodeURIComponent(encontro)}`, { cache: 'no-store', signal });
      if (!res.ok) {
        const errorText = await res.text();
        let message = errorText;
        try {
          const parsed = JSON.parse(errorText);
          message = parsed?.error || parsed?.message || errorText;
        } catch {
          message = errorText;
        }
        throw new Error(message || `Erro HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!data || data.success === false) {
        throw new Error(data?.error || 'Erro ao buscar participantes');
      }
      setParticipantesState(reorderParticipants(data.participantes || []));
      setAusentes(data.ausentes || []);
      setRodaStatus(data.roda?.status || 'ativa');
      setErro('');
    } catch (err: any) {
      if (signal.aborted) return;
      console.error('Erro:', err);
      setErro(err.message?.includes('Erro') ? err.message : 'Erro ao carregar participantes');
    } finally {
      if (!signal.aborted) setCarregando(false);
    }
  };

  useEffect(() => {
    if (!rodando) return;
    const intervalo = setInterval(() => {
      setTempo((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(intervalo);
  }, [rodando]);

  useEffect(() => {
    if (!rodando || tempo > 0) return;

    setRodando(false);
    const usedTime = 120 + minutosAdicionais * 60;

    if (typeof window !== 'undefined') {
      try {
        const audio = new AudioContext();
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.frequency.value = 800;
        gain.gain.setValueAtTime(0.25, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audio.currentTime + 0.45);
        oscillator.start(audio.currentTime);
        oscillator.stop(audio.currentTime + 0.45);
      } catch {
        // Ignorar erros de áudio
      }
    }

    const currentId = falandoId;
    if (currentId) {
      marcarComoFalouPorId(currentId, usedTime);
    }
    setFalandoId(null);
    setFalandoAvulso(null);
    setTempo(120);
    setMinutosAdicionais(0);

    if (filaMaoLevantada.length > 0) {
      const [proxima, ...resto] = filaMaoLevantada;
      setFilaMaoLevantada(resto);
      setFalandoAvulso(proxima);
      return;
    }

    const proxima = participantesRef.current.find((p) => p.id !== currentId && !p.falou);
    if (proxima) {
      setFalandoId(proxima.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tempo, rodando]);

  const adicionarParticipante = async () => {
    const nomeLimpo = novoNome.trim();
    if (nomeLimpo === '') return;
    if (!encontroMissao) {
      setErro('Escolha o encontro antes de entrar na fila.');
      return;
    }

    if (rodaStatus !== 'ativa') {
      setErro('A roda está desativada e não aceita novas inscrições.');
      return;
    }

    try {
      const res = await fetch('/api/roda-vozes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: nomeLimpo, encontro: encontroMissao }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        let message = errorText;
        try {
          const parsed = JSON.parse(errorText);
          message = parsed?.error || parsed?.message || errorText;
        } catch {
          message = errorText;
        }
        throw new Error(message || 'Erro ao adicionar');
      }

      const data = await res.json();
      if (data.jaInscrita) toast.success('Encontro vinculado à sua inscrição na roda!');
      window.dispatchEvent(new Event('missoes:atualizadas'));
      setParticipantesState(reorderParticipants([
        ...participantesRef.current.filter((item) => item.id !== data.participante.id),
        data.participante,
      ]));
      setNovoNome('');
      setErro('');
    } catch (err: any) {
      console.error('Erro:', err);
      setErro(err instanceof Error ? err.message : 'Erro ao adicionar participante');
    }
  };

  const iniciarFala = (id: string) => {
    setFalandoAvulso(null);
    setFalandoId(id);
    setTempo(120);
    setMinutosAdicionais(0);
    setRodando(false);
  };

  const iniciarFalaAvulsa = (nome: string) => {
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) return;
    setFalandoId(null);
    setFalandoAvulso(nomeLimpo);
    setTempo(120);
    setMinutosAdicionais(0);
    setRodando(false);
  };

  const adicionarMaoLevantada = () => {
    const nomeLimpo = nomeMaoLevantada.trim();
    if (!nomeLimpo) return;
    setFilaMaoLevantada((prev) => [...prev, nomeLimpo]);
    setNomeMaoLevantada('');
  };

  const chamarProximaMaoLevantada = () => {
    if (filaMaoLevantada.length === 0) return;
    const [proxima, ...resto] = filaMaoLevantada;
    setFilaMaoLevantada(resto);
    iniciarFalaAvulsa(proxima);
  };

  const proximaParticipante = () => {
    setRodando(false);

    if (falandoAvulso) {
      setFalandoAvulso(null);
      setTempo(120);
      setMinutosAdicionais(0);

      if (filaMaoLevantada.length > 0) {
        chamarProximaMaoLevantada();
        return;
      }

      const nextParticipant = participantesRef.current.find((p) => !p.falou);
      if (nextParticipant) {
        iniciarFala(nextParticipant.id);
      }
      return;
    }

    if (!falandoId) {
      if (filaMaoLevantada.length > 0) {
        chamarProximaMaoLevantada();
        return;
      }
      const nextParticipant = participantesRef.current.find((p) => !p.falou);
      if (nextParticipant) {
        iniciarFala(nextParticipant.id);
      }
      return;
    }

    const usedTime = Math.max(0, 120 + minutosAdicionais * 60 - tempo);
    const idAtual = falandoId;
    marcarComoFalouPorId(idAtual, usedTime);

    if (filaMaoLevantada.length > 0) {
      setFalandoId(null);
      chamarProximaMaoLevantada();
      return;
    }

    const nextParticipant = participantesRef.current.find((p) => p.id !== idAtual && !p.falou);
    if (nextParticipant) {
      iniciarFala(nextParticipant.id);
    } else {
      setFalandoId(null);
      setTempo(120);
      setMinutosAdicionais(0);
    }
  };

  const marcarAusente = async (id: string) => {
    if (registrandoAusencia) return;
    setRegistrandoAusencia(id);
    try {
      const response = await fetch('/api/roda-vozes', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participanteId: id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível registrar a ausência.');
      const restantes = participantesRef.current.filter((item) => item.id !== id);
      const ausente = participantesRef.current.find((item) => item.id === id);
      setParticipantesState(restantes);
      if (ausente) setAusentes((items) => [...items, { id, nome: ausente.nome }]);
      if (falandoId === id) {
        setRodando(false);
        setFalandoId(null);
        setTempo(120);
        setMinutosAdicionais(0);
        if (filaMaoLevantada.length) chamarProximaMaoLevantada();
        else {
          const proxima = restantes.find((item) => !item.falou);
          if (proxima) iniciarFala(proxima.id);
        }
      }
      toast.success('Ausência registrada; participante retirada da fila.');
    } catch (error) {
      console.error('[roda] Erro ao registrar ausência:', error);
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar a ausência.');
    } finally {
      setRegistrandoAusencia(null);
    }
  };

  const formatarTempo = (segundos: number) => {
    const mins = Math.floor(segundos / 60);
    const segs = segundos % 60;
    return `${mins}:${segs.toString().padStart(2, '0')}`;
  };

  const falandoAtual = participantes.find((p) => p.id === falandoId) || null;
  const corTempo = tempo <= 30 && tempo > 0 ? '#dc2626' : tempo === 0 ? '#dc2626' : '#122D34';
  const temProximaDisponivel =
    filaMaoLevantada.length > 0 ||
    !!falandoAvulso ||
    !!falandoId ||
    participantes.some((p) => !p.falou);

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden"
      style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}
    >
      <AquaHeader
        eyebrow="PRESENÇA · CONEXÃO · VIVÊNCIA"
        badge="Escuta & Troca"
        title="Quero falar"
        highlight="na roda"
        description="Um espaço de escuta e respeito. Cada participante pode se inscrever, seguindo a ordem da lista e compartilhando sua voz no tempo certo."
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        {isAdmin && confirmacoes.length > 0 && (
          <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 space-y-4">
            <h2 className="text-xl font-bold">Confirmar participação nos encontros</h2>
            <p className="text-sm">Confirme somente após verificar que a leitora participou do encontro indicado.</p>
            {confirmacoes.map((item) => (
              <div key={`${item.colaboradoraId}:${item.tipo}:${item.encontroId}`} className="flex flex-wrap items-center justify-between gap-3">
                <span>{item.nome} — {item.titulo} ({item.tipo === 'online' ? 'on-line' : 'presencial'})</span>
                <button type="button" onClick={() => confirmarParticipacao(item)} className="rounded-full bg-[#2E6F73] px-4 py-2 text-sm font-bold text-white">
                  Confirmar participação
                </button>
              </div>
            ))}
          </section>
        )}
        {activeBook && (
          <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm flex flex-col md:flex-row items-center gap-8">
            <div className="w-32 md:w-36 shrink-0 p-2.5 bg-[#E2F3F1] rounded-2xl">
              <div className="aspect-[2/3] rounded-xl overflow-hidden bg-white shadow-sm">
                {activeBook.foto ? (
                  <img src={activeBook.foto} alt={activeBook.livro || 'Capa do Livro'} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 text-center">
                    <span className="text-[10px] uppercase tracking-widest text-[#2E6F73]/50 font-bold">Sem capa</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 text-center md:text-left space-y-2.5">
              <span className="inline-block text-[10px] font-bold uppercase tracking-[0.22em] px-3.5 py-1 rounded-full bg-[#86C7C6] text-[#122D34]">
                {activeBook.mes} {activeBook.ano}
              </span>
              <h2 className="text-2xl md:text-4xl text-[#122D34] tracking-tight font-extrabold leading-tight">
                {activeBook.livro}
              </h2>
              {activeBook.autora && (
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                  por {activeBook.autora}
                </p>
              )}
              <p className="text-sm leading-relaxed text-[#122D34]/75 max-w-2xl pt-1">
                Esta é a obra que norteia as partilhas da nossa roda ativa. Traga suas impressões, sentimentos e reflexões.
              </p>
            </div>
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              titulo: 'Tempo de partilha',
              descricao: 'Cada pessoa tem 2 minutos para compartilhar sua voz, podendo adicionar +1 minuto extra.',
              icon: Timer,
            },
            {
              titulo: 'Ordem da fila',
              descricao: 'A lista segue a ordem de entrada ou a fila de mãos levantadas na hora.',
              icon: Hand,
            },
            {
              titulo: 'Escuta acolhedora',
              descricao: 'Respeitar o tempo de cada uma. Escutar sem interromper em um espaço seguro.',
              icon: Scale,
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="p-6 rounded-3xl bg-white border border-[#2E6F73]/15 flex flex-col gap-3 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="w-10 h-10 rounded-full bg-[#D5EFED] text-[#2E6F73] grid place-items-center">
                    <Icon size={18} />
                  </span>
                  <span className="text-xs font-extrabold text-[#2E6F73]">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#122D34] tracking-tight">
                  {item.titulo}
                </h3>
                <p className="text-sm leading-relaxed text-[#122D34]/75">
                  {item.descricao}
                </p>
              </div>
            );
          })}
        </section>

        {erro && (
          <div className="p-4 rounded-2xl border border-rose-300 bg-rose-50 text-rose-700 text-sm font-medium">
            {erro}
          </div>
        )}

        <section className="bg-white rounded-3xl border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                Entrada na roda
              </span>
              <h2 className="text-2xl font-extrabold text-[#122D34] tracking-tight">
                Inscrição para Falar
              </h2>
            </div>
            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.18em] ${
              rodaStatus === 'ativa' ? 'bg-[#D5EFED] text-[#2E6F73]' : 'bg-rose-100 text-rose-700'
            }`}>
              {rodaStatus === 'ativa' ? 'Inscrições abertas' : 'Roda fechada'}
            </span>
          </div>

          {podeVincularMissao && (
            <div className="space-y-2">
              <label htmlFor="encontro-missao" className="text-sm font-bold text-[#2E6F73]">Escolha a roda e o encontro</label>
              <select id="encontro-missao" value={encontroMissao} disabled={registrandoAusencia !== null} onChange={(event) => setEncontroMissao(event.target.value)} className="w-full min-w-0 rounded-xl border border-[#2E6F73]/20 bg-white px-4 py-3 text-sm">
                <option value="">Selecione um encontro</option>
                {encontrosMissao.map((encontro) => <option key={encontro.chave} value={encontro.chave}>{nomeEncontroMissao(encontro)}</option>)}
              </select>
              <p className="text-xs text-[#122D34]/70">Cada encontro tem sua própria fila, disponível somente no mês em que acontece. As missões contam a partir de 2027.</p>
            </div>
          )}
          {!podeVincularMissao && <p className="text-sm">Entre na sua conta para escolher um encontro e participar da fila.</p>}
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Digite seu nome completo..."
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && adicionarParticipante()}
              disabled={rodaStatus !== 'ativa' || !encontroMissao}
              className="w-full min-w-0 flex-1 px-5 py-3.5 rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73] disabled:opacity-50"
            />
            <button
              onClick={adicionarParticipante}
              disabled={rodaStatus !== 'ativa' || !encontroMissao || carregando}
              className="px-7 py-3.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white font-bold text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={16} />
              Entrar na roda
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className={`${isAdmin ? 'lg:col-span-6' : 'lg:col-span-12'} min-w-0 bg-white rounded-3xl border border-[#2E6F73]/15 p-4 sm:p-6 md:p-8 shadow-sm space-y-5`}>
            <div className="flex items-center justify-between border-b border-[#122D34]/10 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                  Ordem de fala
                </span>
                <h2 className="text-2xl font-extrabold text-[#122D34] tracking-tight">
                  Participantes ({participantes.length})
                </h2>
              </div>
            </div>

            {carregando ? (
              <p className="text-sm text-[#122D34]/60 py-6">Carregando participantes...</p>
            ) : participantes.length === 0 ? (
              <p className="text-sm text-[#122D34]/60 py-6">Ninguém na lista ainda. Seja a primeira a entrar!</p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {participantes.map((participante) => {
                  const estaFalando = isAdmin && falandoId === participante.id;
                  return (
                    <div
                      key={participante.id}
                      className={`w-full min-w-0 text-left px-3 py-3 rounded-2xl border transition-all flex flex-wrap items-center gap-2 ${
                        estaFalando
                          ? 'bg-[#86C7C6] border-[#2E6F73] text-[#122D34] shadow-sm'
                          : participante.falou
                            ? 'bg-[#F2FAF9]/60 border-[#2E6F73]/10 opacity-55 cursor-not-allowed'
                            : isAdmin
                              ? 'bg-[#F2FAF9] border-[#2E6F73]/15 hover:bg-[#D5EFED] cursor-pointer'
                              : 'bg-[#F2FAF9] border-[#2E6F73]/15 cursor-default'
                      }`}
                    >
                      <button type="button" disabled={!isAdmin || participante.falou} onClick={() => iniciarFala(participante.id)} className="flex flex-1 items-center gap-2 min-w-0 text-left disabled:cursor-default">
                        <span className="w-8 h-8 rounded-full bg-white text-[#2E6F73] text-xs font-extrabold flex items-center justify-center shrink-0">
                          {String(participante.ordem).padStart(2, '0')}
                        </span>
                        <span className="flex-1 text-sm md:text-base font-bold text-[#122D34] truncate">
                          {participante.nome}
                        </span>
                        {estaFalando ? (
                        <span className="px-3 py-1 rounded-full bg-[#122D34] text-white text-[9px] font-bold uppercase tracking-[0.18em] shrink-0">
                          Falando
                        </span>
                      ) : participante.falou ? (
                        <span className="px-3 py-1 rounded-full bg-white text-[#2E6F73] text-[9px] font-bold uppercase tracking-[0.18em] shrink-0">
                          ✓ Já falou
                        </span>
                      ) : isAdmin ? (
                        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73] shrink-0">
                          Selecionar
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73]/75 shrink-0">
                          Na fila
                        </span>
                        )}
                      </button>
                      {isAdmin && !participante.falou && (
                        <button type="button" disabled={registrandoAusencia !== null} onClick={() => marcarAusente(participante.id)} className="rounded-full border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50" aria-label={`Marcar ${participante.nome} como ausente`}>
                          {registrandoAusencia === participante.id ? 'Registrando...' : 'Ausente'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {isAdmin && (
              <button
                onClick={proximaParticipante}
                disabled={carregando || !temProximaDisponivel}
                className="w-full py-3.5 rounded-full bg-[#2E6F73] hover:bg-[#122D34] text-white font-bold text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight size={17} />
                Próxima pessoa
              </button>
            )}
            {isAdmin && ausentes.length > 0 && (
              <div className="text-sm text-rose-700">
                <p className="font-bold">Não vieram</p>
                <ul>{ausentes.map((item) => <li key={item.id}>{item.nome}</li>)}</ul>
              </div>
            )}
          </section>

          {isAdmin && (
          <section className="lg:col-span-6 min-w-0 bg-white rounded-3xl border border-[#2E6F73]/15 p-4 sm:p-6 md:p-8 shadow-sm space-y-6">
            <div className="border-b border-[#122D34]/10 pb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                Tempo de partilha
              </span>
              <h2 className="text-2xl font-extrabold text-[#122D34] tracking-tight">
                Controle da roda · Cronômetro
              </h2>
              {!encontroMissao && <p className="text-sm mt-2">Selecione um encontro para controlar sua fila.</p>}
            </div>

            {(falandoAtual || falandoAvulso) && (
              <div className="rounded-2xl bg-[#86C7C6]/35 border border-[#2E6F73]/20 p-5 text-center space-y-1">
                <p className="text-[10px] uppercase tracking-[0.24em] font-bold text-[#2E6F73]">
                  Falando agora · {falandoAvulso ? 'Mão levantada na hora' : 'Lista de inscrição'}
                </p>
                <p className="break-words text-2xl md:text-3xl font-extrabold text-[#122D34]">
                  {falandoAvulso || falandoAtual?.nome}
                </p>
              </div>
            )}
            {falandoAtual && (
              <button type="button" disabled={registrandoAusencia !== null} onClick={() => marcarAusente(falandoAtual.id)} className="w-full rounded-full border border-rose-300 px-4 py-3 text-sm font-bold text-rose-700 disabled:opacity-50">
                Não veio — retirar da fila e chamar a próxima
              </button>
            )}

            <div
              className={`p-4 sm:p-8 md:p-10 rounded-3xl border text-center font-mono font-extrabold text-4xl sm:text-5xl md:text-6xl transition-all ${
                tempo === 0
                  ? 'bg-rose-50 border-rose-300 animate-pulse'
                  : 'bg-[#E2F3F1] border-[#2E6F73]/20'
              }`}
              style={{ color: corTempo }}
            >
              {formatarTempo(tempo)}
            </div>

            {tempo === 0 && (
              <p className="text-center text-xs tracking-[0.24em] font-bold uppercase text-rose-600 animate-pulse">
                Tempo encerrado
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setRodando((r) => !r)}
                className="py-3.5 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white font-bold text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
              >
                {rodando ? <><Pause size={15} /> Pausar</> : <><Play size={15} /> Iniciar</>}
              </button>
              <button
                onClick={() => {
                  setTempo(120);
                  setMinutosAdicionais(0);
                  setRodando(false);
                }}
                className="py-3.5 rounded-full bg-[#F2FAF9] hover:bg-[#D5EFED] border border-[#2E6F73]/20 text-[#122D34] font-bold text-[11px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw size={15} /> Reiniciar
              </button>
            </div>

            <button
              onClick={() => {
                setTempo((prev) => prev + 60);
                setMinutosAdicionais((prev) => prev + 1);
              }}
              disabled={minutosAdicionais >= 1}
              className="w-full py-3 rounded-full bg-[#F7F1E6] hover:bg-[#EFE6D4] border border-[#2E6F73]/20 text-[#122D34] font-bold text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus size={14} />
              1 minuto adicional {minutosAdicionais > 0 && '(já utilizado)'}
            </button>

            <div className="pt-4 border-t border-[#122D34]/10 space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                Fila de mãos levantadas
              </p>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Nome de quem levantou a mão..."
                  value={nomeMaoLevantada}
                  onChange={(e) => setNomeMaoLevantada(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && adicionarMaoLevantada()}
                  className="w-full min-w-0 flex-1 basis-full xl:basis-auto px-4 py-2.5 rounded-full border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                />
                <button
                  type="button"
                  onClick={adicionarMaoLevantada}
                  className="px-4 py-2.5 rounded-full text-[10px] uppercase tracking-[0.18em] font-bold bg-[#D5EFED] hover:bg-[#86C7C6] text-[#122D34] transition-colors"
                >
                  Adicionar
                </button>
                <button
                  type="button"
                  onClick={chamarProximaMaoLevantada}
                  disabled={filaMaoLevantada.length === 0}
                  className="px-4 py-2.5 rounded-full text-[10px] uppercase tracking-[0.18em] font-bold bg-[#2E6F73] text-white hover:bg-[#122D34] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Chamar próxima
                </button>
              </div>

              {filaMaoLevantada.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {filaMaoLevantada.map((nome, idx) => (
                    <span
                      key={`${nome}-${idx}`}
                      className="inline-flex items-center rounded-full bg-[#F2FAF9] px-3 py-1 text-xs font-bold text-[#122D34] border border-[#2E6F73]/15"
                    >
                      {idx + 1}. {nome}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#122D34]/55">Nenhuma mão levantada na fila.</p>
              )}
            </div>
          </section>
          )}
        </div>

        <section className="p-8 md:p-10 rounded-3xl bg-[#86C7C6]/35 border border-[#2E6F73]/20 text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full bg-white text-[#2E6F73] flex items-center justify-center shadow-xs">
            <Quote size={18} />
          </div>
          <p className="text-base md:text-lg leading-relaxed font-medium text-[#122D34] max-w-3xl mx-auto">
            &ldquo;Esse é um espaço de escuta e acolhimento. Enquanto uma fala, as outras escutam com respeito e atenção. Cada voz aqui importa.&rdquo;
          </p>
        </section>
      </main>
    </div>
  );
}
