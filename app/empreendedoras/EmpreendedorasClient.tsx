"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AquaHeader } from "@/components/AquaHeader";
import {
  Instagram,
  Star,
  X,
  ArrowRight,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { uploadFile } from "@/lib/upload-client";

const CATEGORIAS = [
  "Bordado",
  "Tecido",
  "Crochê",
  "Macramê",
  "Saúde",
  "Bem-Estar",
  "Literatura",
  "Escrita",
  "Arte",
  "Papelaria",
  "Presentes",
  "Beleza",
  "Estilo",
  "Serviços Profissionais",
  "Gestão",
  "Fotografia",
  "Arquitetura",
  "Design",
  "Gastronomia",
  "Viagens",
  "Pets",
  "Outros",
];

export interface EmpreendedoraItem {
  id: string | number;
  nome: string;
  negocio: string;
  categoria: string | null;
  instagram?: string | null;
  frase: string | null;
  fotoUrl?: string | null;
}

export default function EmpreendedorasClient({
  initialEmpreendedoras,
}: {
  initialEmpreendedoras: EmpreendedoraItem[];
}) {
  const [empreendedoras] = useState<EmpreendedoraItem[]>(initialEmpreendedoras);
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<string>("Todas");

  // Estados do Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [solNegocio, setSolNegocio] = useState("");
  const [solEmpreendedora, setSolEmpreendedora] = useState("");
  const [solEmail, setSolEmail] = useState("");
  const [solTelefone, setSolTelefone] = useState("");
  const [solInstagram, setSolInstagram] = useState("");
  const [solCategoria, setSolCategoria] = useState("");
  const [solFrase, setSolFrase] = useState("");
  const [solLogoUrl, setSolLogoUrl] = useState("");
  const [solUploadingLogo, setSolUploadingLogo] = useState(false);
  const [solEnviando, setSolEnviando] = useState(false);
  const [solEnviado, setSolEnviado] = useState(false);
  const solLogoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.style.overflow = modalOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [modalOpen]);

  const categoriasDisponiveis = useMemo(() => {
    const presentes = new Set(
      empreendedoras.map((item) => item.categoria || "Outros")
    );
    const ordenadas = [
      ...CATEGORIAS.filter((c) => presentes.has(c)),
      ...Array.from(presentes).filter((c) => !CATEGORIAS.includes(c)),
    ];
    return ["Todas", ...ordenadas];
  }, [empreendedoras]);

  const filtradas = useMemo(() => {
    if (categoriaSelecionada === "Todas") return empreendedoras;
    return empreendedoras.filter(
      (item) => (item.categoria || "Outros") === categoriaSelecionada
    );
  }, [empreendedoras, categoriaSelecionada]);

  const grupos = useMemo(() => {
    const ordem = [
      ...CATEGORIAS,
      ...Array.from(new Set(filtradas.map((i) => i.categoria || "Outros"))).filter(
        (c) => !CATEGORIAS.includes(c)
      ),
    ];
    return ordem
      .map((cat) => ({
        categoria: cat,
        items: filtradas.filter((i) => (i.categoria || "Outros") === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtradas]);

  const enviarSolicitacao = async () => {
    const empreendedoraVal = solEmpreendedora.trim();
    const negocioVal = solNegocio.trim();
    const emailVal = solEmail.trim();
    const telefoneVal = solTelefone.trim();
    const instagramVal = solInstagram.trim();
    const categoriaVal = solCategoria.trim();
    const fraseVal = solFrase.trim();
    const logoUrlVal = solLogoUrl.trim();

    if (
      !empreendedoraVal ||
      !negocioVal ||
      !emailVal ||
      !telefoneVal ||
      !instagramVal ||
      !categoriaVal ||
      !fraseVal
    ) {
      alert(
        "Por favor preencha todos os campos: Empreendedora, Nome do Negócio, E-mail, Telefone, Instagram, Categoria e A Essência."
      );
      return;
    }

    setSolEnviando(true);
    try {
      const res = await fetch("/api/solicitacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "empreendedora",
          nome: negocioVal,
          email: emailVal,
          telefone: telefoneVal,
          responsavel: empreendedoraVal,
          instagram: instagramVal,
          categoria: categoriaVal,
          frase: fraseVal,
          logoUrl: logoUrlVal || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.error || "Erro ao enviar solicitação.");
        return;
      }
      setSolEnviado(true);
      setTimeout(() => {
        setModalOpen(false);
        setSolEnviado(false);
        setSolNegocio("");
        setSolEmpreendedora("");
        setSolEmail("");
        setSolTelefone("");
        setSolInstagram("");
        setSolCategoria("");
        setSolFrase("");
        setSolLogoUrl("");
      }, 3500);
    } catch (err) {
      console.error("[empreendedoras] erro ao enviar solicitação:", err);
      alert("Erro ao enviar solicitação.");
    } finally {
      setSolEnviando(false);
    }
  };

  return (
    <div
      className="min-h-screen pb-20 pt-18 lg:pt-20 relative overflow-hidden"
      style={{ backgroundColor: "#F2FAF9", color: "#122D34" }}
    >
      <AquaHeader
        eyebrow="BRASÍLIA · VITRINE DE AFETO"
        badge="Apoie as Mãos Locais"
        title="Vitrine"
        highlight="Criativa"
        description="Um espaço dedicado ao talento que floresce nas mãos das nossas leitoras. Aqui, o empreendedorismo é feito de afeto e histórias."
        meta={`${empreendedoras.length} marcas em destaque`}
      />

      <main className="w-full px-5 md:px-10 lg:px-14 space-y-10 relative z-10">
        {/* FILTRO EM PÍLULAS */}
        <div className="flex flex-wrap items-center gap-2">
          {categoriasDisponiveis.map((cat) => {
            const ativa = categoriaSelecionada === cat;
            return (
              <button
                key={cat}
                onClick={() => setCategoriaSelecionada(cat)}
                className={`px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-[0.16em] transition-all ${
                  ativa
                    ? "bg-[#122D34] text-white shadow-xs"
                    : "bg-white text-[#122D34]/75 border border-[#2E6F73]/15 hover:bg-[#D5EFED]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* VITRINE POR CATEGORIA */}
        {grupos.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#2E6F73]/15 p-12 text-center text-sm text-[#122D34]/60">
            Nenhuma marca cadastrada nesta categoria ainda.
          </div>
        ) : (
          <div className="space-y-14">
            {grupos.map((grupo, groupIdx) => (
              <section key={grupo.categoria} className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#122D34]/12 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-extrabold tracking-[0.22em] px-3 py-1 rounded-full bg-[#86C7C6]/45 text-[#122D34]">
                      {String(groupIdx + 1).padStart(2, "0")}
                    </span>
                    <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#122D34]">
                      {grupo.categoria}
                    </h2>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
                    {grupo.items.length} {grupo.items.length === 1 ? "marca" : "marcas"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {grupo.items.map((item, idx) => (
                    <article
                      key={item.id || idx}
                      className="group bg-white rounded-3xl border border-[#2E6F73]/15 overflow-hidden flex flex-col justify-between hover:shadow-[0_14px_34px_rgba(46,111,115,0.10)] transition-all"
                    >
                      {/* Cabeçalho do Card */}
                      <div className="p-6 pb-5 flex items-center gap-4 border-b border-[#122D34]/8 bg-[#F2FAF9]/60">
                        <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#E2F3F1] border border-[#2E6F73]/15 shrink-0">
                          {item.fotoUrl ? (
                            <img
                              src={item.fotoUrl}
                              alt={item.negocio}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <span className="text-2xl font-extrabold text-[#2E6F73]">
                                {item.negocio?.charAt(0)}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="inline-block text-[9px] font-bold uppercase tracking-[0.2em] px-2.5 py-0.5 rounded-full bg-white text-[#2E6F73] border border-[#2E6F73]/15 mb-1.5">
                            {item.categoria || "Em Destaque"}
                          </span>
                          <h3 className="text-lg font-extrabold text-[#122D34] leading-snug truncate">
                            {item.negocio}
                          </h3>
                          <p className="text-xs font-medium text-[#122D34]/65 truncate">
                            por <span className="font-bold text-[#122D34]">{item.nome}</span>
                          </p>
                        </div>
                      </div>

                      {/* Essência + Instagram */}
                      <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="rounded-2xl bg-[#F7F1E6]/75 p-4 border border-[#2E6F73]/10">
                          <p className="text-sm leading-relaxed text-[#122D34]/85 line-clamp-3">
                            &ldquo;{item.frase}&rdquo;
                          </p>
                        </div>

                        {item.instagram && (
                          <div className="flex justify-end">
                            <a
                              href={`https://instagram.com/${item.instagram.replace("@", "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#2E6F73] hover:text-white bg-[#F2FAF9] hover:bg-[#2E6F73] border border-[#2E6F73]/15 rounded-full px-4 py-2 transition-colors"
                            >
                              <Instagram size={12} />{" "}
                              {item.instagram.replace("@", "")}
                            </a>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* CTA FINAL */}
        <section className="mt-12 bg-[#86C7C6]/35 border border-[#2E6F73]/20 p-8 md:p-14 text-center rounded-3xl relative overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/40" />
          <div className="max-w-xl mx-auto space-y-5 relative z-10">
            <Star className="mx-auto text-[#2E6F73]" size={24} />
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#122D34] tracking-tight leading-tight">
              Sua criatividade também{" "}
              <span className="text-[#2E6F73]">tem lugar aqui.</span>
            </h2>
            <p className="text-sm md:text-base text-[#122D34]/80 leading-relaxed">
              Faz parte do clube e quer sua marca na vitrine? Venha tomar um
              café conosco e compartilhar sua história.
            </p>
            <div className="pt-2">
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-3 text-white px-9 py-4 rounded-full font-bold uppercase text-[10px] tracking-[0.24em] bg-[#122D34] hover:bg-[#2E6F73] transition-colors"
              >
                Tomar um café <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* MODAL AQUA SPLASH */}
      {modalOpen && (
        <div className="fixed inset-0 z-[1000000] flex items-start md:items-center justify-center p-2 pt-24 md:pt-20 overflow-y-auto">
          <div
            className="absolute inset-0 bg-[#122D34]/60 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] border border-[#2E6F73]/20">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute right-5 top-5 p-2 hover:bg-[#F2FAF9] rounded-full transition-colors z-20 text-[#122D34]"
            >
              <X size={20} />
            </button>
            <div className="grid md:grid-cols-5 h-full max-h-[90vh] overflow-y-auto">
              <div className="hidden md:flex md:col-span-2 bg-[#86C7C6] p-10 flex-col justify-between relative overflow-hidden">
                <div className="pointer-events-none absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-white/30" />
                <div className="space-y-6 relative z-10">
                  <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-[#2E6F73]">
                    <Sparkles size={20} />
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-3xl font-extrabold leading-tight text-[#122D34]">
                      Fazer <br />
                      <span className="text-white">Parte</span>
                    </h3>
                    <p className="text-[11px] text-[#122D34]/80 leading-relaxed uppercase tracking-[0.18em] font-bold">
                      Queremos dar visibilidade ao talento das mulheres do nosso clube.
                    </p>
                  </div>
                </div>
                <div className="text-[10px] uppercase tracking-[0.26em] font-bold text-[#122D34]/70 relative z-10">
                  Vitrine Criativa · Brasília
                </div>
              </div>

              <div className="md:col-span-3 p-6 md:p-10 overflow-y-auto max-h-[85vh]">
                <div className="flex flex-col h-full">
                  {solEnviado ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-5 py-16">
                      <div className="w-16 h-16 bg-[#D5EFED] rounded-full flex items-center justify-center">
                        <CheckCircle2 size={32} className="text-[#2E6F73]" />
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-2xl font-extrabold text-[#122D34]">
                          Pedido Recebido!
                        </h4>
                        <p className="text-sm text-[#122D34]/70 max-w-xs mx-auto">
                          Em breve, sua marca poderá florescer em nosso acervo. Logo daremos retorno.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <header className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#2E6F73]">
                          Formulário de Candidatura
                        </span>
                        <h2 className="text-2xl text-[#122D34] font-extrabold tracking-tight">
                          Sua Marca na Vitrine
                        </h2>
                      </header>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            Empreendedora
                          </label>
                          <input
                            type="text"
                            value={solEmpreendedora}
                            onChange={(e) => setSolEmpreendedora(e.target.value)}
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            Nome do Negócio
                          </label>
                          <input
                            type="text"
                            value={solNegocio}
                            onChange={(e) => setSolNegocio(e.target.value)}
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            E-mail
                          </label>
                          <input
                            type="email"
                            value={solEmail}
                            onChange={(e) => setSolEmail(e.target.value)}
                            placeholder="nome@exemplo.com"
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            WhatsApp/Telefone
                          </label>
                          <input
                            type="text"
                            value={solTelefone}
                            onChange={(e) => setSolTelefone(e.target.value)}
                            placeholder="(61) 9xxxx-xxxx"
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            Instagram (@)
                          </label>
                          <input
                            type="text"
                            value={solInstagram}
                            onChange={(e) => setSolInstagram(e.target.value)}
                            placeholder="@seuperfil"
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                            Categoria
                          </label>
                          <select
                            value={solCategoria}
                            onChange={(e) => setSolCategoria(e.target.value)}
                            className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl px-3.5 py-2.5 focus:border-[#2E6F73] outline-none text-sm text-[#122D34]"
                          >
                            <option value="">Selecione...</option>
                            {CATEGORIAS.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                          Logo da Marca
                        </label>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => solLogoInputRef.current?.click()}
                            disabled={solUploadingLogo}
                            className="inline-flex items-center justify-center rounded-full border border-[#2E6F73]/25 bg-[#F2FAF9] px-4 py-2.5 text-xs font-bold text-[#122D34] hover:bg-[#D5EFED] disabled:cursor-wait disabled:opacity-50"
                          >
                            {solUploadingLogo ? "Carregando..." : "Escolher arquivo"}
                          </button>
                          {solLogoUrl && (
                            <span className="text-xs font-medium text-[#2E6F73] line-clamp-1">
                              Logo carregado
                            </span>
                          )}
                        </div>
                        <input
                          type="file"
                          ref={solLogoInputRef}
                          className="hidden"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setSolUploadingLogo(true);
                            try {
                              const url = await uploadFile(file);
                              setSolLogoUrl(url);
                              toast.success("Logo carregado!");
                            } catch (err: any) {
                              alert(err?.message || "Erro ao enviar o logo.");
                            } finally {
                              setSolUploadingLogo(false);
                              if (solLogoInputRef.current)
                                solLogoInputRef.current.value = "";
                            }
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-widest font-bold text-[#2E6F73]">
                          A Essência (Frase de impacto)
                        </label>
                        <textarea
                          value={solFrase}
                          onChange={(e) => setSolFrase(e.target.value)}
                          placeholder="Uma frase que define seu trabalho..."
                          maxLength={180}
                          className="w-full bg-[#F2FAF9] border border-[#2E6F73]/20 rounded-xl p-3 focus:border-[#2E6F73] outline-none text-sm text-[#122D34] min-h-[70px] max-h-[120px] resize-none"
                        />
                        <p className="text-[10px] text-[#122D34]/50">
                          Máx 180 caracteres
                        </p>
                      </div>
                      <button
                        onClick={enviarSolicitacao}
                        disabled={solEnviando}
                        className="w-full bg-[#122D34] hover:bg-[#2E6F73] text-white py-3.5 rounded-full font-bold uppercase text-[10px] tracking-[0.24em] transition-colors disabled:opacity-50"
                      >
                        {solEnviando
                          ? "Submetendo Proposta..."
                          : "Enviar para Curadoria"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
