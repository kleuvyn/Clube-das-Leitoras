"use client";

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Mic, RefreshCw, Trash2, Users } from 'lucide-react';
import { carregarEncontrosMissao, nomeEncontroMissao, type EncontroMissao } from '@/lib/missoes-encontros-client';
import { useAdmin } from '@/lib/admin-context';

interface Participante {
  id: string;
  nome: string;
  ordem: number;
  falou: boolean;
  tempoUtilizado: number;
  minutosAdicionaisUsados: number;
}

export default function AdminRodaVozesPage() {
  const { isAdmin } = useAdmin();
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [encontros, setEncontros] = useState<EncontroMissao[]>([]);
  const [encontro, setEncontro] = useState('');
  const [rodaId, setRodaId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [registrandoAusencia, setRegistrandoAusencia] = useState<string | null>(null);

  const carregarRoda = async () => {
    if (!encontro) return;
    try {
      setLoading(true);
      setErro('');
      const res = await fetch(`/api/roda-vozes?encontro=${encodeURIComponent(encontro)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Falha ao carregar as inscrições para falar na roda.');
      const data = await res.json();
      if (data.success !== true) {
        throw new Error(data.error || 'Resposta inválida da API.');
      }
      setParticipantes(data.participantes || []);
      setRodaId(data.roda?.id ?? null);
      setStatus(data.roda?.status ?? 'desconhecido');
    } catch (err: any) {
      console.error(err);
      setErro(err?.message || 'Erro ao carregar dados.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRodaStatus = async () => {
    if (!rodaId) return;

    const novoStatus = status === 'ativa' ? 'pausada' : 'ativa';
    try {
      const res = await fetch('/api/roda-vozes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rodaId, status: novoStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Falha ao atualizar status.');

      setStatus(data.roda?.status || novoStatus);
      toast.success(`Roda ${novoStatus === 'ativa' ? 'ativada' : 'desativada'} com sucesso.`);
      carregarRoda();
    } catch (err: any) {
      console.error('Erro ao alterar status da roda:', err);
      toast.error(err?.message || 'Erro ao alterar o status da roda.');
    }
  };

  const handleAbrirNovaRoda = async () => {
    if (!rodaId) return;

    const confirmacao = window.confirm(
      'Deseja abrir uma nova roda agora? Vamos limpar a lista atual de nomes e reativar a roda.'
    );

    if (!confirmacao) return;

    try {
      const res = await fetch('/api/roda-vozes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rodaId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Falha ao limpar a lista anterior.');
      }

      setParticipantes([]);
      setStatus(data?.roda?.status || 'ativa');
      toast.success(`Nova roda aberta. ${data?.removedCount ?? 0} nome(s) removido(s).`);
      carregarRoda();
    } catch (err: any) {
      console.error('Erro ao limpar participantes:', err);
      toast.error(err?.message || 'Erro ao limpar a lista anterior.');
    }
  };

  const marcarAusente = async (participante: Participante) => {
    if (registrandoAusencia) return;
    setRegistrandoAusencia(participante.id);
    try {
      const res = await fetch('/api/roda-vozes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participanteId: participante.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível registrar a ausência.');
      setParticipantes((items) => items.filter((item) => item.id !== participante.id));
      toast.success(`${participante.nome} foi marcada como ausente e retirada da fila.`);
    } catch (error) {
      console.error('[roda] Erro ao registrar ausência:', error);
      toast.error(error instanceof Error ? error.message : 'Não foi possível registrar a ausência.');
    } finally {
      setRegistrandoAusencia(null);
    }
  };

  useEffect(() => {
    carregarEncontrosMissao(true).then(setEncontros).catch((error) => {
      console.error('[roda] Erro ao carregar encontros:', error);
      setErro('Não foi possível carregar os encontros deste mês.');
    });
  }, []);

  useEffect(() => {
    setParticipantes([]);
    setRodaId(null);
    setStatus('');
    if (encontro) void carregarRoda();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encontro]);

  return (
    <div className="max-w-6xl mx-auto py-10 px-6 space-y-10 font-alice text-slate-900">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between border-b border-[#E9E4DD] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#f8efe0] px-3 py-1 text-[10px] uppercase tracking-[0.35em] text-slate-700 font-bold">
            <Mic size={14} /> Quero falar na roda
          </div>
          <h1 className="mt-4 text-3xl font-serif italic text-slate-900">Quero falar na roda</h1>
          <p className="max-w-2xl mt-3 text-sm leading-6 text-slate-600">
            Aqui você acompanha a sessão ativa e as inscrições para falar na roda.
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-3 w-full md:w-auto">
          <Button onClick={carregarRoda} disabled={!encontro || loading} variant="outline" className="flex items-center gap-2">
            <RefreshCw size={16} /> Atualizar
          </Button>
          <Button onClick={handleToggleRodaStatus} disabled={!rodaId || loading} className="flex items-center gap-2 bg-rosa-gabi text-white hover:bg-[#8B3A37]">
            {status === 'ativa' ? 'Desativar Roda' : 'Ativar Roda'}
          </Button>
          <button
            onClick={handleAbrirNovaRoda}
            type="button"
            disabled={!rodaId || loading}
            className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium shadow-sm transition-colors"
            style={{ backgroundColor: '#B04D4A', color: '#FFFFFF', border: '1px solid #8B3A37' }}
          >
            <Trash2 size={14} /> Abrir Nova Roda
          </button>
        </div>
      </header>

      <div>
        <label htmlFor="admin-encontro-roda" className="block text-sm font-bold mb-2">Escolha o encontro deste mês</label>
        <select id="admin-encontro-roda" value={encontro} disabled={registrandoAusencia !== null} onChange={(event) => setEncontro(event.target.value)} className="w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3">
          <option value="">Selecione um encontro</option>
          {encontros.map((item) => <option key={item.chave} value={item.chave}>{nomeEncontroMissao(item)}</option>)}
        </select>
        {encontros.length === 0 && !erro && <p className="mt-2 text-sm">Não há roda disponível neste mês.</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-[#E9E4DD] bg-white p-6 shadow-sm">
          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-400">Status</p>
          <p className="mt-3 text-2xl font-semibold text-slate-900 capitalize">{status}</p>
        </div>
        <div className="rounded-3xl border border-[#E9E4DD] bg-white p-6 shadow-sm">
          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-400">Participantes</p>
          <p className="mt-3 text-2xl font-semibold text-slate-900">{participantes.length}</p>
        </div>
        <div className="rounded-3xl border border-[#E9E4DD] bg-white p-6 shadow-sm">
          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-400">Roda ativa</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-700 wrap-break-word">{rodaId ?? 'Nenhuma roda encontrada'}</p>
        </div>
      </div>

      <section className="rounded-4xl border border-[#E9E4DD] bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Lista de Participantes</h2>
            <p className="text-sm text-slate-500">Ordem de fala atual e histórico de presença.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 justify-start sm:justify-end">
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-slate-600">
              <Users size={14} /> {participantes.length}
            </span>
            <button
              onClick={handleAbrirNovaRoda}
              type="button"
              disabled={!rodaId || loading}
              className="inline-flex h-9 items-center gap-2 rounded-md px-4 text-[11px] font-medium uppercase tracking-[0.2em] shadow-sm transition-colors"
              style={{ backgroundColor: '#B04D4A', color: '#FFFFFF', border: '1px solid #8B3A37' }}
            >
              <Trash2 size={13} /> Limpar Lista Anterior
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500">Carregando participantes...</div>
        ) : erro ? (
          <div className="py-12 text-center text-rose-600">{erro}</div>
        ) : participantes.length === 0 ? (
          <div className="py-12 text-center text-slate-500">Nenhum participante registrado ainda.</div>
        ) : (
          <div className="space-y-3">
            {participantes.map((participante) => (
              <div key={participante.id} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#F0ECE7] bg-white p-4">
                <div>
                  <p className="text-base font-semibold text-slate-900">{participante.nome}</p>
                  <p className="text-sm text-slate-500">Ordem #{participante.ordem}</p>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-slate-700 border border-slate-200">
                  {participante.falou ? 'Já falou' : 'Ainda não falou'}
                </div>
                {isAdmin && !participante.falou && (
                  <button type="button" disabled={registrandoAusencia !== null} onClick={() => marcarAusente(participante)} className="rounded-full border border-rose-300 px-4 py-2 text-sm font-bold text-rose-700 disabled:opacity-50">
                    {registrandoAusencia === participante.id ? 'Registrando...' : 'Marcar ausente'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
