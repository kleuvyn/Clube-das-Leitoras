import { db } from '@/lib/db';
import { livroDoMes as livroDoMesTable } from '@/lib/db/schema';
import { desc } from 'drizzle-orm';
import CalendarioClient, { type RodaLiteraria } from './CalendarioClient';
import { AquaHeader } from '@/components/AquaHeader';
import { pageMetadata } from '@/lib/seo';
import { diaBrasilia } from '@/lib/paginas-periodo';

export const dynamic = 'force-dynamic';
export const metadata = pageMetadata(
  'Livros do mês',
  'Conheça as leituras escolhidas pelo Clube das Leitoras e explore nosso calendário literário.',
  '/livros-do-mes',
);

const MESES_NUM: Record<string, number> = {
  janeiro: 1, fevereiro: 2, março: 3, abril: 4,
  maio: 5, junho: 6, julho: 7, agosto: 8,
  setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

function mesNum(r: RodaLiteraria): number {
  if (r.num) return r.num;
  return MESES_NUM[r.mes?.toLowerCase?.() ?? ''] ?? 0;
}

async function getLivrosDoMes(): Promise<RodaLiteraria[]> {
  const rows = await db
    .select({
      id: livroDoMesTable.id,
      mes: livroDoMesTable.mes,
      num: livroDoMesTable.num,
      ano: livroDoMesTable.ano,
      livro: livroDoMesTable.livro,
      autora: livroDoMesTable.autora,
      sinopse: livroDoMesTable.sinopse,
      tag: livroDoMesTable.tag,
      confirmado: livroDoMesTable.confirmado,
    })
    .from(livroDoMesTable)
    .orderBy(desc(livroDoMesTable.ano), desc(livroDoMesTable.num));

  return rows.map(r => ({
    id: r.id,
    mes: r.mes || '',
    num: r.num ?? null,
    ano: r.ano ?? null,
    livro: r.livro || '',
    autora: r.autora || '',
    foto: null, // As imagens pesadas (base64) serão carregadas sob demanda no ClientSide
    sinopse: r.sinopse || '',
    tag: r.tag || 'Leitura do Mês',
    confirmado: r.confirmado ?? false,
  }));
}

export default async function CalendarioJornal() {
  const [anoAtual, mesAtual] = diaBrasilia().split('-').map(Number);

  const livros = await getLivrosDoMes();

  // Determina o livro ativo (mês atual ou mais recente)
  const doAnoAtual = livros.filter(r => r.ano === anoAtual).sort((a, b) => mesNum(a) - mesNum(b));
  let ativoInicial: RodaLiteraria | null =
    doAnoAtual.find(r => mesNum(r) === mesAtual) || null;

  if (!ativoInicial) {
    if (doAnoAtual.length > 0) {
      const nextFuture = doAnoAtual.find(r => mesNum(r) > mesAtual);
      ativoInicial = nextFuture || doAnoAtual.slice().reverse()[0];
    } else {
      ativoInicial = livros[0] || null;
    }
  }

  return (
    <div
      className="min-h-screen pb-20 pt-2 relative z-10 overflow-hidden"
      style={{ backgroundColor: '#F2FAF9', color: '#122D34' }}
    >
      <AquaHeader
        eyebrow="DIRETÓRIO DE AFETO · PLANALTO CENTRAL"
        badge={`Calendário Literário ${anoAtual}`}
        title="A Próxima"
        highlight="Página"
        description="Um calendário de afeto, onde cada mês reserva uma nova história para nos transformar."
      />

      <CalendarioClient
        livros={livros}
        ativoInicial={ativoInicial}
        anoAtual={anoAtual}
        mesAtual={mesAtual}
      />
    </div>
  );
}
