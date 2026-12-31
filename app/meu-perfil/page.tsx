'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Award, Camera, CreditCard, KeyRound, ShieldAlert, Sparkles, User as UserIcon, UserCheck, ArrowRight, Loader2 } from 'lucide-react';
import { AquaHeader } from '@/components/AquaHeader';
import { CarteirinhaDigital, type CarteirinhaDados } from '@/components/CarteirinhaDigital';
import { ConchinhaIcon, SeloBadge } from '@/components/SeloBadge';
import { uploadFile } from '@/lib/upload-client';

type User = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  conchinhas?: number;
  carteirinhaUrl?: string | null;
  carteirinhaData?: CarteirinhaDados | null;
};

interface GamificacaoResumo {
  conchinhas: number;
  selo: { codigo: string; nome: string; minimo: number; descricao: string };
  proximoSelo: { codigo: string; nome: string; minimo: number } | null;
  posicao: number | null;
}

export default function UsuarioPage() {
  const [user, setUser] = useState<User | null>(null);
  const [gamificacao, setGamificacao] = useState<GamificacaoResumo | null>(null);
  const [name, setName] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [showCard, setShowCard] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const load = async () => {
      try {
        const [resUser, resConchinhas] = await Promise.all([
          fetch('/api/usuario', { cache: 'no-store' }),
          fetch('/api/paginasliterarias', { cache: 'no-store' }),
        ]);

        if (!resUser.ok) throw new Error((await resUser.json()).error || 'Falha ao carregar');
        const data = await resUser.json();
        setUser(data.user);
        setName(data.user.name || '');

        if (resConchinhas.ok) {
          const gData = await resConchinhas.json();
          if (gData?.meuPerfil) {
            setGamificacao({
              conchinhas: gData.meuPerfil.conchinhas ?? 0,
              selo: gData.meuPerfil.selo,
              proximoSelo: gData.meuPerfil.proximoSelo ?? null,
              posicao: gData.meuPerfil.posicao ?? null,
            });
          }
        }
      } catch (err: any) {
        setError(err.message || 'Erro ao carregar perfil');
      }
    };
    load();
  }, []);

  const saveName = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/usuario', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Falha ao salvar nome');
      setMessage('Nome atualizado com sucesso.');
      setUser({ ...user, name });
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar nome');
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async () => {
    if (!user) return;
    if (!oldPassword || !newPassword) {
      setError('Preencha senha atual e nova senha');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('A nova senha e a confirmação não conferem');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, oldPass: oldPassword, newPass: newPassword }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Falha ao trocar senha');
      setMessage('Senha alterada com sucesso.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar senha');
    } finally {
      setLoading(false);
    }
  };

  const deleteAccount = async () => {
    if (!confirm('Tem certeza que deseja excluir sua conta? Esta ação desativa e anonimiza seus dados.')) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/usuario', { method: 'DELETE' });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Falha ao excluir conta');
      setMessage('Conta excluída (desativada/anonimizada).');
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir conta');
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);
    setError(null);
    setMessage(null);
    try {
      const url = await uploadFile(file);
      const res = await fetch('/api/usuario', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: url }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Erro ao salvar foto');
      window.dispatchEvent(new Event('missoes:atualizadas'));
      setUser({
        ...user,
        avatarUrl: url,
        carteirinhaData: user.carteirinhaData
          ? { ...user.carteirinhaData, fotoUrl: user.carteirinhaData.fotoUrl || url }
          : null,
      });
      setMessage('Foto de perfil atualizada!');
    } catch (err: any) {
      setError(err?.message || 'Erro ao atualizar foto de perfil.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saldoFolhas = gamificacao?.conchinhas ?? user?.conchinhas ?? 0;
  const seloAtual = gamificacao?.selo ?? {
    codigo: 'pe-na-areia',
    nome: 'Pé na Areia',
    minimo: 0,
    descricao: 'Acabou de chegar na nossa praia literária.',
  };
  const proximoSelo = gamificacao?.proximoSelo ?? null;
  const progressoPct = proximoSelo
    ? Math.min(
        100,
        Math.round(
          ((saldoFolhas - seloAtual.minimo) / Math.max(1, proximoSelo.minimo - seloAtual.minimo)) * 100
        )
      )
    : 100;

  return (
    <main className="min-h-screen pb-20 pt-2 relative overflow-hidden" style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}>
      <AquaHeader
        eyebrow="ÁREA DA LEITORA · CLUBE DAS LEITORAS"
        badge={user ? seloAtual.nome : 'Seu Espaço'}
        title="Meu"
        highlight="Perfil"
        description={
          user
            ? `Olá, ${user.name || 'Leitora'}! Acompanhe suas Páginas Literárias, acesse sua carteirinha e gerencie sua conta.`
            : 'Carregando os seus dados no clube...'
        }
      />

      <div className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        {!user && !error && (
          <div className="py-12 text-center text-sm font-medium opacity-60">
            Carregando dados do perfil...
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-4 text-sm font-medium text-emerald-800">
            {message}
          </div>
        )}

        {user && (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-3xl bg-[#86C7C6]/40 border border-[#2E6F73]/20 p-6 md:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
                <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/40" />

                <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
                  <div className="flex items-center gap-4">
                    {/* Foto do Perfil com botão de troca */}
                    <div className="relative shrink-0">
                      <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white bg-[#E2F3F1] shadow-md flex items-center justify-center">
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={user.name || 'Foto da leitora'}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <UserIcon size={32} className="text-[#2E6F73]/60" />
                        )}
                      </div>
                      <label
                        title="Alterar foto do perfil"
                        className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
                      >
                        {uploadingAvatar ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          disabled={uploadingAvatar}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeloBadge codigo={seloAtual.codigo} nome={seloAtual.nome} size="sm" />
                      </div>
                      <h2 className="text-xl md:text-2xl font-extrabold text-[#122D34]">
                        {user.name || 'Leitora do Clube'}
                      </h2>
                      <p className="text-xs text-[#122D34]/75">{seloAtual.descricao}</p>
                    </div>
                  </div>

                  {gamificacao?.posicao && (
                    <span className="px-4 py-1.5 rounded-full bg-[#122D34] text-white text-[10px] font-bold uppercase tracking-[0.2em]">
                      #{gamificacao.posicao} no Ranking
                    </span>
                  )}
                </div>

                <div className="rounded-2xl bg-white/90 border border-[#2E6F73]/15 p-5 space-y-3 relative z-10">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73] block">
                        Seu saldo de Páginas Literárias
                      </span>
                      <div className="flex items-baseline gap-2 pt-1">
                        <span className="text-4xl font-extrabold text-[#122D34]">{saldoFolhas}</span>
                        <span className="inline-flex items-center gap-1 text-sm font-extrabold text-[#2E6F73]">
                          <ConchinhaIcon size={15} /> Páginas Literárias
                        </span>
                      </div>
                    </div>

                    <Link
                      href="/paginas-literarias"
                      className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white transition-colors"
                    >
                      <Award size={13} /> Ranking e Extrato
                    </Link>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-bold text-[#122D34]/75">
                      <span>
                        {proximoSelo
                          ? `Próximo selo: ${proximoSelo.nome}`
                          : 'Você alcançou o selo máximo!'}
                      </span>
                      {proximoSelo && (
                        <span>faltam {proximoSelo.minimo - saldoFolhas} Folhas</span>
                      )}
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#E2F3F1] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2E6F73] transition-all duration-700"
                        style={{ width: `${progressoPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-3xl bg-white border border-[#2E6F73]/15 p-6 md:p-8 shadow-sm flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                      <CreditCard size={15} /> Identificação Oficial
                    </span>
                    <span
                      className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase tracking-[0.18em] ${
                        user.carteirinhaData || user.carteirinhaUrl
                          ? 'bg-[#D5EFED] text-[#2E6F73]'
                          : 'bg-[#F7F1E6] text-[#122D34]/70'
                      }`}
                    >
                      {user.carteirinhaData || user.carteirinhaUrl ? 'Ativa · 2027' : 'Pendente'}
                    </span>
                  </div>

                  <h2 className="text-2xl font-extrabold text-[#122D34]">
                    Carteirinha Virtual
                  </h2>
                  <p className="text-sm text-[#122D34]/75 leading-relaxed">
                    {user.carteirinhaData || user.carteirinhaUrl
                      ? 'Sua carteirinha com a nova arte oficial já está pronta. Apresente em tela cheia na entrada da biblioteca.'
                      : 'Solicite sua carteirinha oficial para participar das rodas presenciais na biblioteca.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  {user.carteirinhaData || user.carteirinhaUrl ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowCard(true)}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#2E6F73] hover:bg-[#122D34] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] text-white transition-colors"
                      >
                        <Sparkles size={14} /> Abrir Carteirinha
                      </button>
                      <Link
                        href="/carteirinha"
                        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F2FAF9] hover:bg-[#D5EFED] border border-[#2E6F73]/20 px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#122D34] transition-colors"
                      >
                        Ir para aba <ArrowRight size={13} />
                      </Link>
                    </>
                  ) : (
                    <Link
                      href="/carteirinha"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.2em] text-white transition-colors"
                    >
                      Solicitar Carteirinha <ArrowRight size={14} />
                    </Link>
                  )}
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="bg-white p-6 md:p-8 rounded-3xl border border-[#2E6F73]/15 shadow-xs space-y-5">
                <div className="flex items-center gap-2.5 border-b border-[#122D34]/10 pb-3">
                  <UserCheck size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#122D34]">Dados do Perfil</h2>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">E-mail</label>
                  <p className="px-4 py-3 rounded-xl bg-[#F2FAF9] text-sm font-medium text-[#122D34]/80 border border-[#2E6F73]/10">
                    {user.email}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">Nome</label>
                  <input
                    className="w-full px-4 py-3 rounded-xl border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <button
                  disabled={loading}
                  onClick={saveName}
                  className="px-6 py-3 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white text-[11px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-50"
                >
                  Salvar nome
                </button>
              </div>

              <div className="bg-white p-6 md:p-8 rounded-3xl border border-[#2E6F73]/15 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 border-b border-[#122D34]/10 pb-3">
                  <KeyRound size={18} className="text-[#2E6F73]" />
                  <h2 className="text-xl font-extrabold text-[#122D34]">Trocar Senha</h2>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">Senha atual</label>
                  <input
                    type="password"
                    className="w-full px-4 py-3 rounded-xl border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">Nova senha</label>
                    <input
                      type="password"
                      className="w-full px-4 py-3 rounded-xl border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">Confirmar senha</label>
                    <input
                      type="password"
                      className="w-full px-4 py-3 rounded-xl border border-[#2E6F73]/20 bg-[#F2FAF9] text-sm text-[#122D34] outline-none focus:border-[#2E6F73]"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  disabled={loading}
                  onClick={changePassword}
                  className="px-6 py-3 rounded-full bg-[#2E6F73] hover:bg-[#122D34] text-white text-[11px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-50"
                >
                  Alterar senha
                </button>
              </div>
            </section>

            <section className="bg-white p-6 md:p-8 rounded-3xl border border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-rose-700">
                  <ShieldAlert size={17} />
                  <h2 className="text-base font-extrabold">Excluir conta</h2>
                </div>
                <p className="text-xs text-[#122D34]/70">
                  Essa ação desativa sua conta e anonimiza seus dados pessoais no banco.
                </p>
              </div>
              <button
                disabled={loading}
                onClick={deleteAccount}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-[10px] font-bold uppercase tracking-[0.2em] transition-colors disabled:opacity-50 shrink-0"
              >
                Excluir conta
              </button>
            </section>
          </>
        )}

        {showCard && (user?.carteirinhaData || user?.carteirinhaUrl) && (
          <div
            className="fixed inset-0 z-[1000] flex items-start justify-center bg-[#122D34]/85 backdrop-blur-sm p-4 overflow-y-auto sm:items-center"
            onClick={() => setShowCard(false)}
          >
            <div
              className="relative flex flex-col items-center gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setShowCard(false)}
                className="self-end rounded-full bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#122D34] shadow-md hover:bg-[#D5EFED]"
                aria-label="Fechar carteirinha"
              >
                ✕ Fechar
              </button>
              <CarteirinhaDigital
                dados={
                  user?.carteirinhaData || {
                    nome: user?.name || 'Leitora do Clube',
                    whatsapp: user?.phone || '',
                    email: user?.email,
                  }
                }
                fullScreen
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
