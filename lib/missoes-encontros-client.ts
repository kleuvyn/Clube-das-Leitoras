export interface EncontroMissao {
  chave: string;
  titulo: string;
  tipo: string;
  data: string | null;
  naFila: boolean;
}

export async function carregarEncontrosMissao(somenteMesAtual = false): Promise<EncontroMissao[]> {
  const response = await fetch(`/api/missoes/encontros${somenteMesAtual ? '?fila=1' : ''}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível carregar os encontros para a missão.');
  const data = await response.json();
  if (!Array.isArray(data.encontros)) throw new Error('Resposta inválida ao carregar encontros.');
  return data.encontros;
}

export function nomeEncontroMissao(encontro: EncontroMissao) {
  const data = encontro.data ? new Date(encontro.data) : null;
  const dataFormatada = data && !Number.isNaN(data.getTime())
    ? ` · ${data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`
    : '';
  return `${encontro.tipo} · ${encontro.titulo}${dataFormatada}`;
}
