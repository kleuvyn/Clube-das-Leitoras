"use client";

import React, { useEffect, useRef, useState } from 'react';
import { uploadFile } from '@/lib/upload-client';
import { Button } from '@/components/ui/button';
import { Camera, Phone, User, Loader2, CheckCircle2, X } from 'lucide-react';
import { AquaHeader } from '@/components/AquaHeader';
import { CarteirinhaDigital, type CarteirinhaDados } from '@/components/CarteirinhaDigital';

type User = {
  email: string;
  name?: string | null;
  carteirinhaUrl?: string | null;
  carteirinhaData?: CarteirinhaDados | null;
};

export default function CarteirinhaPage() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [isLogged, setIsLogged] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [cardExpanded, setCardExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openCard = () => {
    setShowCard(true);
    window.requestAnimationFrame(() => setCardExpanded(true));
  };

  const closeCard = () => {
    setCardExpanded(false);
    window.setTimeout(() => setShowCard(false), 350);
  };

  const toggleCard = () => {
    if (showCard) {
      closeCard();
      return;
    }
    openCard();
  };

  const loadUser = async () => {
    try {
      const res = await fetch('/api/usuario', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    const getCookie = (name: string) => {
      const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return match ? decodeURIComponent(match[1]) : null;
    };
    const loggedEmail = getCookie('clube-user-email');
    setIsLogged(!!loggedEmail);
    if (loggedEmail) {
      setEmail(loggedEmail);
    }

    if (loggedEmail) {
      loadUser();
    }
  }, []);

  useEffect(() => {
    document.body.style.overflow = showCard ? 'hidden' : 'auto';
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [showCard]);

  const handleFotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await uploadFile(file);
      setFotoUrl(url);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Erro ao enviar a foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleClearFoto = () => {
    setFotoUrl('');
    setError('');
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!nome.trim() || !email.trim() || !whatsapp.trim() || !fotoUrl.trim()) {
      setError('Por favor preencha nome completo, e-mail, WhatsApp e envie uma foto.');
      return;
    }

    setSending(true);
    try {
      const res = await fetch('/api/solicitacoes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: 'carteirinha',
          nome: nome.trim(),
          email: email.trim(),
          whatsapp: whatsapp.trim(),
          fotoUrl: fotoUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Erro ao enviar a solicitação.');
      }
      if (data?.autoApproved) {
        setSuccess('Sua carteirinha foi aprovada automaticamente e já está disponível!');
        await loadUser();
      } else {
        setSuccess('Solicitação de carteirinha enviada com sucesso! Em breve a curadoria entrará em contato.');
      }
      setNome('');
      setWhatsapp('');
      setFotoUrl('');
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Erro ao enviar a solicitação.');
    } finally {
      setSending(false);
    }
  };

  const handleDownloadPhoto = async () => {
    if (!fotoUrl) return;

    try {
      const response = await fetch(fotoUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const fileExtension = blob.type?.split('/')[1] || 'jpg';
      const fileName = `${nome.trim().replace(/\s+/g, '_') || 'carteirinha'}_foto.${fileExtension}`;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.open(fotoUrl, '_blank');
    }
  };

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative overflow-hidden"
      style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}
    >
      <AquaHeader
        eyebrow="CARTEIRINHA OFICIAL · BRASÍLIA"
        badge="Identificação do Clube"
        title="Carteirinha"
        highlight="Clube das Leitoras"
        description="A carteirinha oficial é a sua chave de acesso aos debates literários e símbolo da sua presença na nossa comunidade."
      />

      <main className="w-full px-5 md:px-10 lg:px-14">

        <div className="grid gap-8 lg:grid-cols-[1.5fr_0.9fr] items-start">
          <section className="space-y-8">
            {(user?.carteirinhaData || user?.carteirinhaUrl) ? (
              <div className="rounded-3xl border border-[#2E6F73]/20 bg-white p-6 md:p-10 shadow-[0_14px_40px_rgba(46,111,115,0.08)] space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#122D34]/10 pb-5">
                  <div className="flex items-center gap-3.5">
                    <div className="rounded-2xl bg-[#D5EFED] p-3 text-[#2E6F73]">
                      <CheckCircle2 size={22} />
                    </div>
                    <div>
                      <h2 className="text-xl md:text-2xl font-extrabold text-[#122D34]">Sua carteirinha está pronta</h2>
                      <p className="text-xs md:text-sm text-[#122D34]/65">
                        Apresente este cartão digital na entrada da biblioteca.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="py-2 flex justify-center">
                  <CarteirinhaDigital
                    dados={
                      user?.carteirinhaData || {
                        nome: user?.name || 'Leitora do Clube',
                        email: user?.email,
                      }
                    }
                    onExpand={openCard}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-3xl border border-[#2E6F73]/15 bg-white p-6 md:p-8 shadow-sm">
                  <div className="flex items-start gap-4 mb-5">
                    <div className="rounded-2xl bg-[#D5EFED] p-3 text-[#2E6F73]">
                      <Camera size={22} />
                    </div>
                    <div>
                      <h2 className="text-xl md:text-2xl font-extrabold text-[#122D34]">O que precisamos receber</h2>
                      <p className="mt-1 text-sm text-[#122D34]/65">
                        Se você já tem cadastro ativo no site, sua carteirinha é aprovada automaticamente ao enviar o pedido e gerada com a nova arte oficial.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 text-sm text-[#122D34]/80 pt-4 border-t border-[#122D34]/10">
                    <div>• Foto para identificação na carteirinha</div>
                    <div>• Nome completo</div>
                    <div>• E-mail para contato e confirmação</div>
                    <div>• WhatsApp — o mesmo número do grupo</div>
                  </div>
                </div>

                {!isLogged ? (
                  <div className="rounded-3xl border border-[#2E6F73]/20 bg-[#86C7C6]/35 p-6 md:p-8 shadow-sm space-y-4">
                    <h2 className="text-xl font-extrabold text-[#122D34]">Acesso reservado</h2>
                    <p className="text-sm text-[#122D34]/80">
                      Este pedido só pode ser feito por quem já tem cadastro no Clube das Leitoras.
                    </p>
                    <a
                      href="/login"
                      className="inline-flex items-center justify-center rounded-full bg-[#122D34] hover:bg-[#2E6F73] px-7 py-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white transition-colors"
                    >
                      Entrar no Clube
                    </a>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-[#2E6F73]/15 bg-white p-6 md:p-8 shadow-sm">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">Nome completo</label>
                      <div className="rounded-2xl border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <User size={17} className="text-[#2E6F73]" />
                          <input
                            value={nome}
                            onChange={(event) => setNome(event.target.value)}
                            placeholder="Seu nome completo"
                            className="w-full bg-transparent text-sm text-[#122D34] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">E-mail</label>
                      <div className="rounded-2xl border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <User size={17} className="text-[#2E6F73]" />
                          <input
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="seu@email.com"
                            className="w-full bg-transparent text-sm text-[#122D34] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">WhatsApp</label>
                      <div className="rounded-2xl border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Phone size={17} className="text-[#2E6F73]" />
                          <input
                            value={whatsapp}
                            onChange={(event) => setWhatsapp(event.target.value)}
                            placeholder="(61) 9 9999-9999"
                            className="w-full bg-transparent text-sm text-[#122D34] outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">Foto</label>
                      <div className="rounded-2xl border border-[#2E6F73]/20 bg-[#F2FAF9] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Camera size={17} className="text-[#2E6F73]" />
                          <input
                            ref={inputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFotoChange}
                            className="w-full text-sm text-[#122D34] file:mr-4 file:rounded-full file:border-0 file:bg-[#D5EFED] file:px-4 file:py-2 file:text-xs file:font-bold file:text-[#2E6F73]"
                          />
                        </div>
                      </div>
                      {uploading && (
                        <div className="text-sm text-[#2E6F73] flex items-center gap-2">
                          <Loader2 className="animate-spin" size={16} /> Enviando foto...
                        </div>
                      )}
                      {fotoUrl && (
                        <div className="rounded-2xl overflow-hidden border border-[#2E6F73]/20 max-w-xs">
                          <img src={fotoUrl} alt="Prévia da foto" className="w-full h-auto object-cover" />
                        </div>
                      )}
                      {fotoUrl && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            onClick={handleDownloadPhoto}
                            className="rounded-full bg-[#122D34] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white hover:bg-[#2E6F73]"
                          >
                            Baixar foto
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={handleClearFoto}
                            className="rounded-full bg-[#F2FAF9] text-[#122D34] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-[#D5EFED]"
                          >
                            Remover foto
                          </Button>
                        </div>
                      )}
                    </div>

                    {error && (
                      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {error}
                      </div>
                    )}
                    {success && (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                        {success}
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={sending || uploading}
                      className="w-full justify-center rounded-full bg-[#2E6F73] px-6 py-4 text-xs font-bold uppercase tracking-[0.22em] text-white hover:bg-[#122D34] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {sending ? 'Enviando...' : 'Enviar solicitação'}
                    </Button>
                  </form>
                )}
              </>
            )}
          </section>

          <aside className="space-y-5 rounded-3xl border border-[#2E6F73]/15 bg-white p-6 md:p-8 shadow-sm">
            <div>
              <div className="flex items-center gap-2.5 text-[#2E6F73]">
                <CheckCircle2 size={20} />
                <h2 className="text-lg font-extrabold text-[#122D34]">Sobre a Carteirinha</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#122D34]/75">
                Se você já tem cadastro ativo no site, sua carteirinha é aprovada automaticamente ao enviar o pedido e fica pronta aqui e no seu perfil.
              </p>
            </div>
            <ul className="space-y-2.5 text-sm text-[#122D34]/80 pt-3 border-t border-[#122D34]/10">
              <li>• A carteirinha é obrigatória para participação nas rodas de leitura.</li>
              <li>• Somente participantes cadastradas poderão acessar a sala da biblioteca durante os encontros.</li>
              <li>• A carteirinha é personalizada e serve como identificação oficial no clube.</li>
              <li>• A carteirinha é 100% virtual e pode ser apresentada em tela cheia (frente e verso) diretamente pelo site.</li>
            </ul>
            <p className="rounded-2xl border border-[#C88196]/30 bg-[#C88196]/10 p-4 text-sm leading-relaxed text-[#122D34]/85">
              <strong className="text-[#C88196]">Atenção:</strong> a permanência no grupo oficial do WhatsApp é necessária para manter o acesso às áreas privadas e à carteirinha. Ao sair do grupo, esses acessos serão suspensos; as páginas públicas do site continuarão disponíveis.
            </p>
          </aside>
        </div>
      </main>

      {showCard && (user?.carteirinhaData || user?.carteirinhaUrl) && (
        <div
          className="fixed inset-0 z-[1000] flex items-start justify-center bg-[#122D34]/90 backdrop-blur-md p-4 overflow-y-auto sm:items-center"
          onClick={closeCard}
        >
          <div
            className={`relative flex flex-col items-center gap-4 transition-all duration-300 ${
              cardExpanded ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeCard}
              className="self-end inline-flex items-center gap-2 rounded-full bg-white text-[#122D34] px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] shadow-lg hover:bg-[#D5EFED]"
            >
              <X size={15} /> Fechar
            </button>
            <CarteirinhaDigital
              dados={
                user?.carteirinhaData || {
                  nome: user?.name || 'Leitora do Clube',
                  email: user?.email,
                }
              }
              fullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
