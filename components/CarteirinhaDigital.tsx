"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, RotateCw, User } from "lucide-react";

export interface CarteirinhaDados {
  nome: string;
  whatsapp?: string | null;
  fotoUrl?: string | null;
  email?: string | null;
  approvedAt?: string | number | Date | null;
}

interface Props {
  dados: CarteirinhaDados;
  onExpand?: () => void;
  compact?: boolean;
  fullScreen?: boolean;
}

export function CarteirinhaDigital({
  dados,
  onExpand,
  compact = false,
  fullScreen = false,
}: Props) {
  const [lado, setLado] = useState<"frente" | "verso">("frente");
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [dados.fotoUrl]);

  const nomeFormatado = (dados.nome || "LEITORA DO CLUBE").trim().toUpperCase();
  const partesNome = nomeFormatado.split(/\s+/);
  const primeiraLinha = partesNome[0] || "";
  const segundaLinha = partesNome.slice(1).join(" ");
  const whatsappTexto = (dados.whatsapp || "").trim();

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      {/* CARTÃO */}
      <div
        onClick={onExpand}
        className={`relative w-full ${
          fullScreen ? "max-w-none" : compact ? "max-w-[270px]" : "max-w-[330px]"
        } aspect-[591/1004] rounded-3xl overflow-hidden shadow-[0_22px_55px_rgba(18,45,52,0.22)] ring-4 ring-white select-none ${
          onExpand ? "cursor-pointer transition-transform hover:scale-[1.01]" : ""
        }`}
        style={
          fullScreen
            ? {
                width: "min(calc(100vw - 2rem), 520px)",
              }
            : undefined
        }
      >
        {lado === "frente" ? (
          <>
            <img
              src="/carteirinha-frente.png"
              alt="Frente da carteirinha"
              className="absolute inset-0 w-full h-full"
            />

            {/* Nome da leitora */}
            <div className="absolute left-[6%] top-[10.8%] w-[88%] z-10 pointer-events-none">
              <p
                className="font-extrabold uppercase leading-[0.94] tracking-[-0.03em] text-[#F5A8D3] drop-shadow-[2px_2px_0_rgba(18,45,52,0.25)] break-words"
                style={{ fontSize: "clamp(1.35rem, 4.4vw, 2.15rem)" }}
              >
                <span className="block truncate">{primeiraLinha}</span>
                {segundaLinha && <span className="block truncate">{segundaLinha}</span>}
              </p>
            </div>

            {/* Foto com uma pequena margem para a borda do celular */}
            <div className="absolute left-[8.4%] top-[31.2%] w-[32.7%] h-[40.5%] rounded-[14%/7%] overflow-hidden bg-[#86C7C6] z-10">
              {dados.fotoUrl && !imgError ? (
                <img
                  src={dados.fotoUrl}
                  alt={dados.nome}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/80">
                  <User size={36} />
                </div>
              )}
            </div>

            {/* WhatsApp ao lado do ícone */}
            {whatsappTexto && (
              <div className="absolute left-[60%] top-[41.1%] w-[37%] z-10 pointer-events-none">
                <p
                  className="font-extrabold text-white drop-shadow-[0_1px_2px_rgba(18,45,52,0.35)] truncate"
                  style={{ fontSize: "clamp(0.62rem, 1.5vw, 0.82rem)" }}
                >
                  {whatsappTexto}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col bg-white text-[#122D34]">
            {/* Faixa superior geométrica da arte */}
            <div className="relative h-[36%] w-full overflow-hidden shrink-0">
              <img
                src="/carteirinha-verso.png"
                alt="Arte do verso da carteirinha"
                className="w-full h-full object-cover object-top"
              />
            </div>

            {/* Conteúdo do verso em português */}
            <div className="flex-1 flex flex-col justify-between p-5 sm:p-6 bg-white">
              <div className="space-y-3">
                <h3 className="text-lg sm:text-xl font-black uppercase leading-[0.95] tracking-[-0.03em] text-[#122D34]">
                  Termos &amp;
                  <span className="block">Condições</span>
                </h3>

                <p className="text-[11px] sm:text-xs leading-relaxed text-[#122D34]/80">
                  Esta carteirinha é pessoal e intransferível, válida exclusivamente para a leitora cadastrada acessar a biblioteca, participar das rodas e aproveitar os benefícios do clube.
                </p>

                <div className="rounded-xl bg-[#F2FAF9] border-l-4 border-[#2E6F73] px-3 py-2.5">
                  <p className="text-[11px] sm:text-xs font-bold italic text-[#2E6F73] leading-snug">
                    &ldquo;Onde a última página é apenas o começo de uma boa conversa.&rdquo;
                  </p>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2 pt-3 border-t border-[#122D34]/10">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-[#2E6F73] block">
                      Emissão
                    </span>
                    <span className="text-[11px] font-extrabold text-[#122D34]">
                      01/01/2027
                    </span>
                  </div>
                  <div>
                    <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-[#2E6F73] block">
                      Validade
                    </span>
                    <span className="text-[11px] font-extrabold text-[#122D34]">
                      31/12/2027
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <img
                    src="/logo-clube-leitoras-completa.png"
                    alt="Clube das Leitoras"
                    className="w-8 h-8 object-contain"
                  />
                  <span className="text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#122D34] leading-none mt-1">
                    Clube das Leitoras
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTÕES DE AÇÃO RÁPIDA */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="inline-flex items-center gap-2 rounded-full bg-[#122D34] hover:bg-[#2E6F73] text-white px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors shadow-sm"
          >
            <Maximize2 size={13} /> Abrir em Tela Cheia
          </button>
        )}
        <button
          type="button"
          onClick={() => setLado((l) => (l === "frente" ? "verso" : "frente"))}
          className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-[#D5EFED] border border-[#2E6F73]/20 text-[#122D34] px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
        >
          <RotateCw size={13} /> {lado === "frente" ? "Ver Verso" : "Ver Frente"}
        </button>
      </div>
    </div>
  );
}
