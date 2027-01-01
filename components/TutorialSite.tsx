"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, BookOpen, Compass, IdCard, Sparkles, X } from "lucide-react";

const etapas = [
  {
    titulo: "Bem-vinda à nova versão!",
    texto: "Conheça os principais espaços do Clube das Leitoras em poucos passos. Você pode voltar a este guia pelo botão de ajuda no topo do site.",
    icon: Sparkles,
  },
  {
    titulo: "Explore o clube",
    texto: "No celular, deslize a barra inferior para explorar as páginas ou toque em Mais para abrir o menu e entrar. No computador, os links ficam no topo.",
    icon: Compass,
  },
  {
    titulo: "Participe das leituras",
    texto: "Descubra os Livros do Mês e as conversas em Na Roda. Depois de entrar, explore também eventos, votação, sorteios e a roda on-line.",
    icon: BookOpen,
  },
  {
    titulo: "Seu espaço de leitora",
    texto: "Após entrar, acesse Perfil para seus dados, Páginas para acompanhar suas missões e pontos, e Carteirinha para solicitar ou consultar seu cartão aprovado.",
    icon: IdCard,
  },
];

export function TutorialSite({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [indice, setIndice] = useState(0);
  const etapa = etapas[indice];
  const Icon = etapa.icon;

  const mudarAbertura = (nextOpen: boolean) => {
    if (!nextOpen) setIndice(0);
    onOpenChange(nextOpen);
  };

  return (
    <Dialog.Root open={open} onOpenChange={mudarAbertura}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[120] bg-[#122D34]/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[121] w-[calc(100%-2rem)] max-w-md max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[2rem] border border-[#2E6F73]/20 bg-[#F2FAF9] p-6 text-[#122D34] shadow-2xl sm:p-8">
          <Dialog.Close asChild>
            <button type="button" aria-label="Fechar tutorial" className="absolute right-5 top-5 rounded-full bg-white p-2 text-[#122D34] hover:bg-[#D5EFED]">
              <X size={18} />
            </button>
          </Dialog.Close>
          <div className="mb-5 inline-flex rounded-2xl bg-[#D5EFED] p-3 text-[#2E6F73]">
            <Icon size={24} aria-hidden="true" />
          </div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#2E6F73]">
            Conheça o site · {indice + 1} de {etapas.length}
          </p>
          <Dialog.Title className="pr-5 text-2xl font-extrabold">{etapa.titulo}</Dialog.Title>
          <Dialog.Description className="mt-3 min-h-24 text-sm leading-relaxed text-[#122D34]/80">
            {etapa.texto}
          </Dialog.Description>
          <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
            {etapas.map((item, index) => (
              <span key={item.titulo} className={`h-1.5 rounded-full ${index === indice ? "w-6 bg-[#2E6F73]" : "w-2 bg-[#2E6F73]/25"}`} />
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between gap-3">
            {indice > 0 ? (
              <button type="button" onClick={() => setIndice(indice - 1)} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-bold text-[#2E6F73] hover:bg-white">
                <ArrowLeft size={16} /> Voltar
              </button>
            ) : (
              <button type="button" onClick={() => mudarAbertura(false)} className="rounded-full px-3 py-2 text-sm font-bold text-[#2E6F73] hover:bg-white">
                Agora não
              </button>
            )}
            <button
              type="button"
              onClick={() => indice === etapas.length - 1 ? mudarAbertura(false) : setIndice(indice + 1)}
              className="inline-flex items-center gap-2 rounded-full bg-[#2E6F73] px-5 py-3 text-sm font-bold text-white hover:bg-[#122D34]"
            >
              {indice === etapas.length - 1 ? "Começar a explorar" : "Próximo"}
              {indice < etapas.length - 1 && <ArrowRight size={16} />}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
