import { diaBrasilia } from '@/lib/paginas-periodo';

type Indicador = 'dias' | 'secoes' | 'comentarios' | 'respostas' | 'leituras' | 'favoritos';
type Evento = { tipo: string; referencia: string; dia_ref: string };
type Objetivo = { indicador: Indicador; quantidade: number };
type Missao = { id: string; objetivos: Objetivo[]; descricao: string };

const indicadores: { id: Indicador; descricao: (n: number) => string }[] = [
  { id: 'dias', descricao: (n) => `entrar no clube em ${n} ${n === 1 ? 'dia' : 'dias'} da semana` },
  { id: 'secoes', descricao: (n) => `explorar ${n} ${n === 1 ? 'seção' : 'seções'} do site` },
  { id: 'comentarios', descricao: (n) => `comentar em ${n} ${n === 1 ? 'publicação ou roda' : 'publicações ou rodas'} diferentes` },
  { id: 'respostas', descricao: (n) => `responder a ${n} ${n === 1 ? 'comentário' : 'comentários'} de outras leitoras` },
  { id: 'leituras', descricao: (n) => `compartilhar ${n} ${n === 1 ? 'leitura do mês' : 'leituras do mês'} no blog` },
  { id: 'favoritos', descricao: (n) => `compartilhar ${n} ${n === 1 ? 'livro favorito' : 'livros favoritos'} no blog` },
];

const missoes: Missao[] = [];
for (let i = 0; i < indicadores.length; i++) {
  for (let j = i + 1; j < indicadores.length; j++) {
    for (const [a, b] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
      missoes.push({
        id: `${indicadores[i].id}-${a}-${indicadores[j].id}-${b}`,
        objetivos: [{ indicador: indicadores[i].id, quantidade: a }, { indicador: indicadores[j].id, quantidade: b }],
        descricao: `${indicadores[i].descricao(a)} e ${indicadores[j].descricao(b)}.`,
      });
    }
  }
}

// Uma ordem fixa embaralhada dá a todas as leitoras a mesma sequência sem precisar de cron.
let estado = 370137;
for (let i = missoes.length - 1; i > 0; i--) {
  estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
  const j = estado % (i + 1);
  [missoes[i], missoes[j]] = [missoes[j], missoes[i]];
}

export function missaoColetiva(agora = new Date()) {
  const dia = diaBrasilia(agora);
  const data = new Date(`${dia}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() - ((data.getUTCDay() + 6) % 7));
  const semana = data.toISOString().slice(0, 10);
  const indice = Math.floor((data.getTime() - Date.parse('2027-01-04T00:00:00Z')) / (7 * 86400000));
  return { semana, missao: indice >= 0 ? missoes[indice] ?? null : null, encerradas: indice >= missoes.length };
}

export function progressoColetivo(missao: Missao, eventos: Evento[]) {
  const contar = (indicador: Indicador) => {
    if (indicador === 'dias') return new Set(eventos.filter((e) => e.tipo === 'visita').map((e) => e.dia_ref)).size;
    const tipo = { secoes: 'visita', comentarios: 'comentario', respostas: 'resposta', leituras: 'publicacao_leituras', favoritos: 'publicacao_favoritos' }[indicador];
    return new Set(eventos.filter((e) => e.tipo === tipo).map((e) => e.referencia)).size;
  };
  return missao.objetivos.map((objetivo) => ({
    ...objetivo,
    descricao: indicadores.find((item) => item.id === objetivo.indicador)!.descricao(objetivo.quantidade),
    atual: Math.min(contar(objetivo.indicador), objetivo.quantidade),
  }));
}
