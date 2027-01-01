"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  UserPlus, Mail, User, Trash2, Edit3, Search, Loader2, Send, X, Save, ShieldCheck, ShieldOff, MessageCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { contaPodeAcessar, statusRestringeAcesso } from '@/lib/acesso-conta';

const corLeitora = "#2E6F73";

const ROLES = [
  { value: 'convidada', label: 'Leitora' },
  { value: 'colaboradora', label: 'Colaboradora' },
  { value: 'admin', label: 'Curadoria (Admin)' },
];

export default function LeitorasAdmin() {
  const [lista, setLista] = useState<any[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('convidada');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 0, hasMore: false });
  const [whatsPhones, setWhatsPhones] = useState('');
  const [whatsFile, setWhatsFile] = useState<File | null>(null);
  const [whatsPreview, setWhatsPreview] = useState<{
    participantesImportados: number;
    totalVerificadas: number;
    encontradasCount: number;
    semTelefone: number;
    removidasCount: number;
    retornaramCount: number;
    removidas: Array<{
      id: string;
      email: string;
      name: string | null;
      phone: string | null;
      motivo?: string;
    }>;
    retornaram: Array<{ email: string; name: string | null; phone: string | null }>;
  } | null>(null);
  const [selectedSuspensions, setSelectedSuspensions] = useState<string[]>([]);
  const [suspensionFilter, setSuspensionFilter] = useState('');
  const whatsFileInputRef = useRef<HTMLInputElement>(null);
  const loadId = useRef(0);
  const [syncingWhats, setSyncingWhats] = useState(false);
  const limit = 15;

  const load = async (pageNum = 1) => {
    const requestId = ++loadId.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(pageNum), limit: String(limit) });
      if (statusFilter && statusFilter !== 'todas') params.append('status', statusFilter);
      if (searchTerm.trim()) params.append('search', searchTerm.trim());
      const res = await fetch(`/api/colaboradores?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (requestId !== loadId.current) return;
      setLista(Array.isArray(data.data) ? data.data : []);
      setPagination(data.pagination || { total: 0, pages: 0, hasMore: false });
      setPage(pageNum);
    } catch (e) {
      if (requestId === loadId.current) {
        console.error(e);
        toast.error('Não foi possível carregar as leitoras.');
      }
    } finally {
      if (requestId === loadId.current) setLoading(false);
    }
  };

  useEffect(() => {
    setStatusFilter(window.location.hash === '#inativas' ? 'inativas' : 'todas');
  }, []);

  useEffect(() => {
    if (statusFilter !== null) load(1);
  }, [statusFilter, searchTerm]);

  const scrollTop = () => document.getElementById('admin-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });

  const filteredList = lista;

  const handleEdit = (u: any) => {
    setEditing({ id: u.id, name: u.name, role: u.role, active: contaPodeAcessar(u), initialActive: contaPodeAcessar(u) });
    scrollTop();
  };

  const handleInvite = async () => {
    if (!email || !name || !invitePhone) return toast.error('Nome, e-mail e WhatsApp com DDD são obrigatórios para o convite.');
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores/invite', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, phone: invitePhone, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error);

      if (data.emailError) {
        toast.warning(
          `Acesso criado! E-mail não pôde ser enviado. Passe a senha temporária manualmente: ${data.tempPassword}`,
          { duration: 20000 }
        );
      } else {
        toast.success(`Convite enviado para ${name}!`);
      }
      setEmail(''); setName(''); setInvitePhone(''); setInviteRole('convidada');
      scrollTop();
      await load(1);
    } catch (err: any) {
      toast.error(err.message ?? 'Erro ao processar convite.');
    } finally {
      setLoading(false);
    }
  };
  const handleBlock = async (u: any) => {
    if (!confirm(`Bloquear leitora "${u.name}"?`)) return;
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, status: 'bloqueada' }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha ao bloquear');
      toast.success(`${u.name} bloqueada com sucesso.`);
      await load(page);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao bloquear.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnblock = async (u: any) => {
    if (!confirm(`Desbloquear leitora "${u.name}"?`)) return;
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: u.id,
          status: u.status === 'saiu_grupo' || u.status === 'retornou_grupo'
            ? 'retornou_grupo'
            : 'ativa',
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha ao desbloquear');
      toast.success(`${u.name} reativada com sucesso.`);
      await load(page);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao desbloquear.');
    } finally {
      setLoading(false);
    }
  };

  const handleExclude = async (u: any) => {
    if (!confirm(`Marcar leitora "${u.name}" como excluída?`)) return;
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, status: 'excluida' }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Falha ao excluir');
      toast.success(`${u.name} marcada como excluída.`);
      await load(page);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao excluir.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (u: any) => {
    if (!confirm(`Remover o acesso de "${u.name}"? Esta ação não pode ser desfeita.`)) return;
    try {
      const res = await fetch(`/api/colaboradores?id=${u.id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao remover');
      toast.success(`${u.name} removida do clube.`);
      await load(page);
    } catch (err: any) {
      toast.error(err.message ?? 'Erro ao remover.');
    }
  };

  const handleApprove = async (u: any) => {
    if (!confirm(`Aprovar leitora "${u.name}" e enviar senha temporária?`)) return;
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores/approve', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Falha ao aprovar');
      toast.success('Leitora aprovada com sucesso!');
      await load(page);
    } catch (err: any) {
      toast.error(err.message ?? 'Erro na aprovação.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setLoading(true);
    try {
      const res = await fetch('/api/colaboradores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editing.id, name: editing.name, role: editing.role, ...(editing.active !== editing.initialActive ? { active: editing.active } : {}) }),
      });
      if (!res.ok) throw new Error();
      toast.success('Perfil atualizado!');
      setEditing(null);
      await load(page);
    } catch {
      toast.error('Erro ao salvar alterações.');
    } finally {
      setLoading(false);
    }
  };

  const getWhatsappSyncRequest = (action: 'preview' | 'sync', selectedIds?: string[]) => {
    if (whatsFile) {
      const body = new FormData();
      body.append('action', action);
      body.append('file', whatsFile);
      if (action === 'sync' && selectedIds !== undefined) {
        body.append('selectedIds', JSON.stringify(selectedIds));
      }
      return { body, headers: undefined };
    }

    const phones = whatsPhones
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (phones.length === 0) {
      throw new Error('Selecione um arquivo ou cole os telefones atuais do grupo.');
    }

    return {
      body: JSON.stringify({
        action,
        participantes: phones,
        ...(action === 'sync' && selectedIds !== undefined ? { selectedIds } : {}),
      }),
      headers: { 'Content-Type': 'application/json' },
    };
  };

  const handlePreviewWhatsapp = async () => {
    setSyncingWhats(true);
    try {
      const options = getWhatsappSyncRequest('preview');
      const res = await fetch('/api/whatsapp/sync', {
        method: 'POST',
        credentials: 'include',
        ...options,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erro ao conferir a lista');
      setWhatsPreview(data);
      setSelectedSuspensions(
        Array.isArray(data.removidas) ? data.removidas.map((p: any) => p.id) : [],
      );
      setSuspensionFilter('');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao conferir a lista do WhatsApp.');
      setWhatsPreview(null);
      setSelectedSuspensions([]);
    } finally {
      setSyncingWhats(false);
    }
  };

  const handleSyncWhatsapp = async () => {
    if (!whatsPreview) return toast.error('Confira a lista antes de aplicar a sincronização.');
    const totalFlagged = whatsPreview.removidas.length;
    const totalSelected = selectedSuspensions.length;
    const totalKept = totalFlagged - totalSelected;

    const confirmMessage =
      totalFlagged > 0 && totalSelected === 0
        ? `Nenhuma das ${totalFlagged} contas foi marcada para suspensão — todas serão mantidas ativas. Deseja apenas atualizar a lista do grupo (${whatsPreview.participantesImportados} telefones)${whatsPreview.retornaramCount > 0 ? ` e registrar ${whatsPreview.retornaramCount} retorno(s)` : ''}?`
        : `A lista contém ${whatsPreview.participantesImportados} telefones. ` +
          `${totalSelected} de ${totalFlagged} conta(s) selecionada(s) terão o acesso privado e a carteirinha suspensos` +
          (totalKept > 0 ? ` (${totalKept} serão mantidas ativas)` : '') +
          `. Os cadastros serão mantidos e o site público continuará acessível. Aplicar?`;

    if (!confirm(confirmMessage)) return;

    setSyncingWhats(true);
    try {
      const options = getWhatsappSyncRequest('sync', selectedSuspensions);
      const res = await fetch('/api/whatsapp/sync', {
        method: 'POST',
        credentials: 'include',
        ...options,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Erro ao sincronizar WhatsApp');
      toast.success(
        `Concluído: ${data.removidasCount ?? 0} acesso(s) privado(s) suspenso(s)` +
        (data.mantidasAtivasCount ? `; ${data.mantidasAtivasCount} mantida(s) ativa(s)` : '') +
        `; ${data.retornaramCount ?? 0} ex-integrante(s) identificada(s) novamente no grupo.`,
      );
      setWhatsPhones('');
      setWhatsFile(null);
      if (whatsFileInputRef.current) whatsFileInputRef.current.value = '';
      setWhatsPreview(null);
      setSelectedSuspensions([]);
      setSuspensionFilter('');
      await load(1);
    } catch (err: any) {
      toast.error(err.message || 'Erro ao sincronizar grupo do WhatsApp.');
    } finally {
      setSyncingWhats(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20 text-[#122D34]">
      
      <header className="flex justify-between items-center bg-white p-7 rounded-3xl border-2 border-[#D5EFED] shadow-sm">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#122D34]">Leitoras &amp; WhatsApp</h1>
          <p className="text-[#2E6F73] mt-1 text-sm font-medium">Gerencie acessos, convites e sincronize quem saiu do grupo do WhatsApp.</p>
        </div>
      </header>

      <div className="space-y-8">
        
        
        <aside className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">

          
          {editing && (
            <div className="lg:col-span-2 bg-[#F2FAF9] p-7 rounded-3xl border-2 border-[#86C7C6] shadow-sm space-y-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#2E6F73] flex items-center gap-2">
                  <Edit3 size={14} /> Editando
                </h3>
                <button onClick={() => setEditing(null)} className="text-[#122D34]/40 hover:text-[#122D34] transition-all">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2E6F73] uppercase ml-2 tracking-widest">Nome</label>
                <div className="relative">
                  <User className="absolute left-4 top-3.5 text-[#2E6F73]/50" size={16} />
                  <input 
                    value={editing.name}
                    onChange={e => setEditing({ ...editing, name: e.target.value })}
                    className="w-full pl-11 p-3.5 bg-white rounded-2xl text-sm outline-none border border-[#D5EFED]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2E6F73] uppercase ml-2 tracking-widest">Nível de Acesso</label>
                <select
                  value={editing.role}
                  onChange={e => setEditing({ ...editing, role: e.target.value })}
                  className="w-full p-3.5 bg-white rounded-2xl text-sm outline-none border border-[#D5EFED]"
                >
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={() => setEditing({ ...editing, active: !editing.active })}
                  className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-xl transition-all border ${editing.active ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-rose-50 border-rose-200 text-rose-500'}`}
                >
                  {editing.active ? <><ShieldCheck size={12} /> Ativa</> : <><ShieldOff size={12} /> Inativa</>}
                </button>
                <span className="text-[10px] text-[#122D34]/60">Clique para alternar</span>
              </div>

              <Button
                onClick={handleSaveEdit}
                disabled={loading}
                className="w-full h-12 rounded-2xl text-white font-bold uppercase text-[10px] tracking-widest shadow border-none"
                style={{ backgroundColor: corLeitora }}
              >
                {loading ? <Loader2 className="animate-spin" size={16} /> : <><Save size={14} className="mr-2" /> Salvar Alterações</>}
              </Button>
            </div>
          )}

          
          <div className="bg-white p-7 rounded-3xl border-2 border-[#D5EFED] shadow-sm">
            <h3 className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#2E6F73] mb-5 flex items-center gap-2">
              <UserPlus size={14} /> Convidar para o Clube
            </h3>
            
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2E6F73]/80 uppercase ml-2 tracking-widest">Nome Completo</label>
                <div className="relative">
                  <User className="absolute left-4 top-3.5 text-[#2E6F73]/40" size={16} />
                  <input 
                    value={name} 
                    onChange={(e) => setName(e.target.value)} 
                    placeholder="Ex: Maria Silva" 
                    className="w-full pl-11 p-3.5 bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl text-sm outline-none focus:bg-white transition-all" 
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2E6F73]/80 uppercase ml-2 tracking-widest">E-mail de Acesso</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-3.5 text-[#2E6F73]/40" size={16} />
                  <input 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    placeholder="leitora@email.com" 
                    className="w-full pl-11 p-3.5 bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl text-sm outline-none focus:bg-white transition-all" 
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="invite-phone" className="text-[10px] font-bold text-[#2E6F73]/80 uppercase ml-2 tracking-widest">WhatsApp com DDD</label>
                <input
                  id="invite-phone"
                  type="tel"
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="(61) 99999-8888"
                  className="w-full p-3.5 bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl text-sm outline-none focus:bg-white transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#2E6F73]/80 uppercase ml-2 tracking-widest">Nível de Acesso</label>
                <select
                  value={inviteRole}
                  onChange={e => setInviteRole(e.target.value)}
                  className="w-full p-3.5 bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl text-sm outline-none focus:bg-white transition-all"
                >
                  {ROLES.filter(r => r.value !== 'admin').map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>

              <div className="pt-2">
                <Button 
                  onClick={handleInvite} 
                  disabled={loading} 
                  className="w-full h-12 rounded-2xl text-white font-bold uppercase text-[10px] tracking-widest shadow-md border-none hover:bg-[#122D34]"
                  style={{ backgroundColor: corLeitora }}
                >
                  {loading ? <Loader2 className="animate-spin" /> : <><Send size={14} className="mr-2" /> Enviar Convite com Senha</>}
                </Button>
                <p className="text-[10px] text-center text-[#122D34]/60 mt-3">
                  O número deve estar na lista sincronizada. O acesso é criado e os dados de login são enviados por e-mail.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white p-7 rounded-3xl border-2 border-[#D5EFED] shadow-sm space-y-4">
            <h3 className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#2E6F73] flex items-center gap-2">
              <MessageCircle size={14} /> Sincronizar Grupo WhatsApp
            </h3>
            <p className="text-xs text-[#122D34]/70 leading-relaxed">
              Envie uma lista completa do grupo em Excel (.xlsx), Word (.docx) ou PDF (.pdf), ou cole os telefones com DDD. Você também pode baixar a planilha atualizada do site, adicionar/remover linhas e reenviar aqui. Quem não estiver nela terá o acesso privado e a carteirinha suspensos; o cadastro fica salvo e as páginas públicas continuam acessíveis.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="/api/whatsapp/sync?export=xlsx"
                download
                className="inline-flex items-center gap-2 rounded-2xl border border-[#2E6F73]/30 bg-[#F2FAF9] px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#2E6F73] hover:bg-[#D5EFED] transition-colors"
              >
                Baixar Planilha Atualizada (.xlsx)
              </a>
            </div>
            <input
              ref={whatsFileInputRef}
              type="file"
              accept=".xlsx,.docx,.pdf"
              onChange={(event) => {
                setWhatsFile(event.target.files?.[0] ?? null);
                setWhatsPhones('');
                setWhatsPreview(null);
                setSelectedSuspensions([]);
                setSuspensionFilter('');
              }}
              className="w-full rounded-2xl border border-[#D5EFED] bg-[#F2FAF9] p-3 text-xs"
            />
            <textarea
              value={whatsPhones}
              onChange={(e) => {
                setWhatsPhones(e.target.value);
                setWhatsFile(null);
                if (whatsFileInputRef.current) whatsFileInputRef.current.value = '';
                setWhatsPreview(null);
                setSelectedSuspensions([]);
                setSuspensionFilter('');
              }}
              rows={4}
              placeholder={"61999998888\n61988887777\nUse DDD e informe a lista completa"}
              className="w-full p-3.5 bg-[#F2FAF9] border border-[#D5EFED] rounded-2xl text-xs font-mono outline-none focus:bg-white transition-all"
            />
            {whatsPreview && (
              <div className="rounded-2xl border border-[#D5EFED] bg-[#F2FAF9] p-4 text-xs leading-relaxed text-[#122D34] space-y-3">
                <div>
                  <p><strong>{whatsPreview.participantesImportados}</strong> telefones encontrados no arquivo/lista.</p>
                  <p><strong>{whatsPreview.encontradasCount}</strong> contas ativas conferem; <strong>{whatsPreview.removidasCount}</strong> não constam na lista.</p>
                  {whatsPreview.retornaramCount > 0 && (
                    <p><strong>{whatsPreview.retornaramCount}</strong> ex-integrante(s) voltaram a constar no grupo; a reativação do acesso continua dependendo da administração.</p>
                  )}
                </div>

                {whatsPreview.removidas.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 space-y-2">
                    <p className="font-bold text-amber-950">Por que essas contas serão suspensas?</p>
                    <p className="text-[11px] text-amber-900">
                      O telefone cadastrado no site para essas {whatsPreview.removidas.length} conta(s) não foi encontrado entre os {whatsPreview.participantesImportados} números da lista do WhatsApp enviada. A suspensão bloqueia apenas áreas privadas e carteirinha (o cadastro não é apagado). Desmarque quem você deseja manter ativa.
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-bold text-[#122D34]">
                        {selectedSuspensions.length} de {whatsPreview.removidas.length} selecionada(s) para suspender
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSuspensions(whatsPreview.removidas.map((p) => p.id))}
                          className="rounded-lg border border-[#2E6F73]/30 bg-white px-2.5 py-1 text-[10px] font-bold text-[#2E6F73] hover:bg-[#D5EFED]/50"
                        >
                          Selecionar todas
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedSuspensions([])}
                          className="rounded-lg border border-[#2E6F73]/30 bg-white px-2.5 py-1 text-[10px] font-bold text-[#122D34]/70 hover:bg-slate-100"
                        >
                          Desmarcar todas
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={suspensionFilter}
                      onChange={(e) => setSuspensionFilter(e.target.value)}
                      placeholder="Filtrar por nome, e-mail ou telefone..."
                      className="w-full rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-[11px] outline-none focus:border-[#2E6F73]"
                    />
                    <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {whatsPreview.removidas
                        .filter((pessoa) => {
                          const q = suspensionFilter.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            (pessoa.name ?? '').toLowerCase().includes(q) ||
                            pessoa.email.toLowerCase().includes(q) ||
                            (pessoa.phone ?? '').toLowerCase().includes(q)
                          );
                        })
                        .map((pessoa) => {
                          const checked = selectedSuspensions.includes(pessoa.id);
                          return (
                            <li key={pessoa.id} className="rounded-lg border border-amber-200/80 bg-white p-2">
                              <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedSuspensions((prev) =>
                                      prev.includes(pessoa.id)
                                        ? prev.filter((id) => id !== pessoa.id)
                                        : [...prev, pessoa.id],
                                    )
                                  }
                                  className="mt-0.5 h-3.5 w-3.5 accent-[#2E6F73]"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-[#122D34] truncate">
                                    {pessoa.name || pessoa.email}
                                  </div>
                                  <div className="text-[11px] text-[#122D34]/70 break-all">
                                    {pessoa.phone ? `Tel: ${pessoa.phone}` : 'Sem telefone'} · {pessoa.email}
                                  </div>
                                  <div className="text-[10px] text-amber-800 mt-0.5">
                                    Motivo: {pessoa.motivo || 'Telefone cadastrado não encontrado na lista do WhatsApp.'}
                                  </div>
                                </div>
                              </label>
                            </li>
                          );
                        })}
                    </ul>
                  </div>
                )}

                {whatsPreview.retornaram.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer font-bold">Ver ex-integrantes reconhecidas no grupo</summary>
                    <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto pl-4">
                      {whatsPreview.retornaram.map((pessoa) => (
                        <li key={pessoa.email}>{pessoa.name || pessoa.email}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {whatsPreview.semTelefone > 0 && (
                  <p className="mt-2 text-amber-800">{whatsPreview.semTelefone} conta(s) ativa(s) sem telefone válido não serão comparadas.</p>
                )}
              </div>
            )}
            <Button
              onClick={handlePreviewWhatsapp}
              disabled={syncingWhats}
              className="w-full h-11 rounded-2xl border border-[#2E6F73] bg-white text-[#2E6F73] font-bold uppercase text-[10px] tracking-widest hover:bg-[#F2FAF9]"
            >
              {syncingWhats ? <Loader2 className="animate-spin" size={14} /> : 'Conferir Lista'}
            </Button>
            <Button
              onClick={handleSyncWhatsapp}
              disabled={syncingWhats || !whatsPreview}
              className="w-full h-11 rounded-2xl bg-[#122D34] hover:bg-[#2E6F73] text-white font-bold uppercase text-[10px] tracking-widest"
            >
              {syncingWhats ? (
                <Loader2 className="animate-spin" size={14} />
              ) : whatsPreview && whatsPreview.removidas.length > 0 ? (
                `Aplicar (${selectedSuspensions.length} suspensões)`
              ) : (
                'Aplicar Sincronização'
              )}
            </Button>
          </div>
        </aside>

        
        <section id="inativas" className="space-y-4 scroll-mt-4">
          <div className="bg-white p-6 rounded-3xl border-2 border-[#D5EFED] shadow-sm overflow-hidden">
            <h2 className="px-4 mb-2 text-lg font-bold">Controle de contas</h2>
            <p className="px-4 mb-4 text-xs text-[#122D34]/70">Selecione Inativas para ver contas bloqueadas, excluídas e outras contas sem acesso privado.</p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-4 mb-6 gap-3">
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-4 top-3 text-slate-300" size={14} />
                <input 
                  placeholder="Buscar por nome, e-mail ou telefone..." 
                  className="w-full pl-10 p-2.5 bg-slate-50 rounded-xl text-xs outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {['todas', 'inativas', 'ativa', 'saiu_grupo', 'retornou_grupo', 'bloqueada', 'excluida'].map(status => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    aria-pressed={statusFilter === status}
                    className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors ${statusFilter === status ? 'bg-[#2E6F73] text-white' : 'bg-[#F2FAF9] text-[#2E6F73] hover:bg-[#D5EFED]'}`}
                  >
                    {status === 'todas'
                      ? 'Todas'
                      : status === 'inativas'
                      ? 'Inativas'
                      : status === 'ativa'
                      ? 'Ativas'
                      : status === 'saiu_grupo'
                      ? 'Saiu do WhatsApp'
                      : status === 'retornou_grupo'
                      ? 'Voltou ao grupo'
                      : status === 'bloqueada'
                      ? 'Bloqueadas'
                      : 'Excluídas'}
                  </button>
                ))}
              </div>
              <div className="text-right">
                <span className="text-2xl font-serif italic text-slate-900">{pagination.total}</span>
                <span className="block text-[8px] font-bold uppercase text-slate-400 tracking-tighter">Contas no filtro</span>
              </div>
            </div>

            <div className="divide-y divide-slate-50">
              {loading ? (
                <p className="p-4 text-sm text-slate-500">Carregando contas...</p>
              ) : filteredList.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">Nenhuma conta encontrada neste filtro.</p>
              ) : filteredList.map((u) => (
                <div key={u.id} className={`flex flex-col gap-4 p-4 hover:bg-slate-50 transition-all group rounded-2xl lg:flex-row lg:items-center lg:justify-between ${editing?.id === u.id ? 'bg-violet-50' : ''}`}>
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4 min-w-0">
                    <div className="h-12 w-12 bg-slate-100 rounded-full flex items-center justify-center font-serif italic text-slate-400 border-2 border-white shadow-sm overflow-hidden">
                      {u.avatarUrl ? <img src={u.avatarUrl} className="w-full h-full object-cover" alt={u.name} /> : (u.name?.[0] ?? '?')}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-serif text-lg italic text-slate-800 leading-none wrap-break-word">{u.name}</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-1 uppercase tracking-widest break-all">{u.email}</p>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 justify-start lg:w-auto lg:justify-end">
                    <span className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest whitespace-nowrap ${
                      u.role === 'admin' ? 'bg-amber-50 text-slate-900' :
                      u.role === 'colaboradora' ? 'bg-violet-50 text-violet-500' :
                      'bg-slate-100 text-slate-500'
                    }`}>
                      {u.role === 'admin' ? 'Curadoria' : u.role === 'colaboradora' ? 'Colaboradora' : 'Leitora'}
                    </span>
                    
                    {!contaPodeAcessar(u) && (
                      <span className="px-2 py-1 rounded-full text-[8px] font-black uppercase tracking-widest bg-rose-50 text-rose-400">
                        {statusRestringeAcesso(u.status) && u.status?.toLowerCase().startsWith('bloq')
                          ? 'Bloqueada'
                          : statusRestringeAcesso(u.status)
                          ? 'Excluída'
                          : u.status === 'saiu_grupo'
                          ? 'Acesso suspenso · saiu do WhatsApp'
                          : u.status === 'retornou_grupo'
                          ? 'Voltou ao grupo · aguardando reativação'
                          : 'Pendente'}
                      </span>
                    )}
                    {u.active && u.status === 'retornou_grupo' && (
                      <span className="px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 whitespace-nowrap">
                        Voltou ao grupo
                      </span>
                    )}

                    {u.email !== 'clubedasleitorasbsb@gmail.com' && (
                      <div className="w-full flex flex-wrap gap-1 opacity-100 transition-opacity justify-start lg:w-auto lg:justify-end lg:ml-0">
                        {!contaPodeAcessar(u) && (
                          <button
                            onClick={() => handleUnblock(u)}
                            className="p-2 text-green-500 hover:text-emerald-600 transition-colors"
                            title="Reativar"
                          >
                            <ShieldCheck size={15} />
                          </button>
                        )}
                        {u.status === 'ativa' && (
                          <button
                            onClick={() => handleBlock(u)}
                            className="p-2 text-orange-500 hover:text-orange-600 transition-colors"
                            title="Bloquear"
                          >
                            <ShieldOff size={15} />
                          </button>
                        )}
                        <button
                          onClick={() => handleExclude(u)}
                          className="p-2 text-rose-500 hover:text-rose-600 transition-colors"
                          title="Marcar como excluída"
                        >
                          <Trash2 size={15} />
                        </button>
                        <button
                          onClick={() => handleEdit(u)}
                          className="p-2 text-slate-300 hover:text-violet-500 transition-colors"
                          title="Editar"
                        >
                          <Edit3 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Paginação */}
        {!loading && filteredList.length > 0 && pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-4 mt-12 mb-8">
            <button
              onClick={() => load(Math.max(1, page - 1))}
              disabled={page === 1}
              className="px-6 py-2 rounded-lg font-bold uppercase text-[10px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: page === 1 ? '#ddd' : corLeitora, color: 'white' }}
            >
              ← Anterior
            </button>
            <span className="text-xs text-slate-500 italic">Página {page} de {pagination.pages}</span>
            <button
              onClick={() => load(page + 1)}
              disabled={!pagination.hasMore}
              className="px-6 py-2 rounded-lg font-bold uppercase text-[10px] tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: !pagination.hasMore ? '#ddd' : corLeitora, color: 'white' }}
            >
              Próxima →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}