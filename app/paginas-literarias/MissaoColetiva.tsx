"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Dados = {
  semana: string;
  encerradas: boolean;
  missao: { descricao: string } | null;
  progresso?: { descricao: string; atual: number; quantidade: number }[];
  concluida?: boolean;
  comentarios?: { nome: string; texto: string; meu: boolean }[];
};

export default function MissaoColetiva() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [entrar, setEntrar] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const response = await fetch("/api/missoes/coletiva", { cache: "no-store" });
      if (response.status === 401) {
        setEntrar(true);
        return;
      }
      if (!response.ok) throw new Error("Não foi possível carregar a missão da semana.");
      setDados(await response.json());
      setErro("");
    } catch (error) {
      console.error("[missoes] Erro ao carregar missão coletiva:", error);
      setErro("Não foi possível carregar a missão da semana.");
    }
  }, []);

  useEffect(() => {
    carregar();
    window.addEventListener("missoes:atualizadas", carregar);
    return () => window.removeEventListener("missoes:atualizadas", carregar);
  }, [carregar]);

  const enviar = async (method: "POST" | "DELETE") => {
    if (!dados) return;
    setSalvando(true);
    try {
      const response = await fetch("/api/missoes/coletiva", {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "POST" ? JSON.stringify({ semana: dados.semana, texto }) : undefined,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível salvar seu comentário.");
      setTexto("");
      await carregar();
    } catch (error) {
      console.error("[missoes] Erro ao salvar comentário:", error);
      setErro(error instanceof Error ? error.message : "Não foi possível salvar seu comentário.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <section id="missao-coletiva" className="rounded-3xl bg-white border border-[#2E6F73]/15 p-6 md:p-8 space-y-4">
      <h2 className="text-2xl font-extrabold">Missão coletiva da semana · +30 Páginas</h2>
      <p className="text-sm">A mesma missão para todas, com uma nova combinação a cada segunda-feira.</p>
      {erro && <p role="alert" className="text-red-700">{erro}</p>}
      {entrar ? <p><Link className="underline" href="/login">Entre na sua conta</Link> para acompanhar a missão.</p>
        : !dados ? <p>Carregando missão...</p>
        : !dados.missao ? <p>{dados.encerradas ? "As 60 missões foram concluídas no calendário. Não haverá repetição automática." : "A primeira missão começa em 4 de janeiro de 2027."}</p>
        : <>
          <p className="font-bold capitalize">{dados.missao.descricao}</p>
          <ul className="space-y-1">
            {dados.progresso?.map((item) => <li key={item.descricao}>{item.descricao}: {item.atual}/{item.quantidade}</li>)}
          </ul>
          <p className="font-bold">{dados.concluida ? "Missão concluída! Você ganhou 30 Páginas." : "Conclua os dois objetivos nesta semana para ganhar 30 Páginas."}</p>
          <div className="border-t border-[#2E6F73]/15 pt-4 space-y-3">
            <h3 className="font-bold">Conte como foi sua missão</h3>
            <label htmlFor="comentario-missao" className="block text-sm">Você conseguiu? Compartilhe sua experiência.</label>
            <textarea id="comentario-missao" value={texto} onChange={(event) => setTexto(event.target.value)} maxLength={1000} className="w-full rounded-xl border border-[#2E6F73]/30 p-3" />
            <button type="button" disabled={salvando || !texto.trim()} onClick={() => enviar("POST")} className="rounded-full bg-[#2E6F73] px-4 py-2 font-bold text-white disabled:opacity-50">Publicar ou atualizar</button>
            {dados.comentarios?.map((comentario, index) => (
              <div key={`${comentario.nome}:${index}`} className="rounded-xl bg-[#F2FAF9] p-3">
                <p className="font-bold">{comentario.nome}</p>
                <p className="whitespace-pre-wrap">{comentario.texto}</p>
                {comentario.meu && <div className="flex gap-4 text-sm">
                  <button type="button" className="underline" onClick={() => setTexto(comentario.texto)}>Editar</button>
                  <button type="button" disabled={salvando} className="underline" onClick={() => enviar("DELETE")}>Apagar</button>
                </div>}
              </div>
            ))}
          </div>
        </>}
    </section>
  );
}
