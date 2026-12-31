import { db, writeClient } from '@/lib/db';
import { colaboradoras } from '@/lib/db/schema';
import { eq, sql } from 'drizzle-orm';
import { diaBrasilia, periodoPaginas, pontosComentario } from '@/lib/paginas-periodo';

export type ConchinhaAcao =
  | 'login_diario'
  | 'comentario'
  | 'curtida_blog'
  | 'curtida_comentario'
  | 'post_blog'
  | 'votacao'
  | 'sorteio'
  | 'roda_vozes'
  | 'roda_online_reflexao'
  | 'leitura_reflexao'
  | 'evento_rsvp'
  | 'perfil_foto'
  | 'missao_leituras_mes'
  | 'missao_livros_favoritos'
  | 'missao_visita_3'
  | 'missao_visita_5'
  | 'missao_comentario_dias'
  | 'missao_comentario_posts'
  | 'missao_resposta'
  | 'missao_explorar'
  | 'missao_coletiva'
  | 'missao_tres_semanas'
  | 'missao_anotacao_livro'
  | 'missao_resenha_livro'
  | 'missao_voto_comentario'
  | 'missao_roda_reflexao'
  | 'bonus_admin';

export interface ConchinhaRegra {
  acao: ConchinhaAcao;
  titulo: string;
  descricao: string;
  pontos: number;
  limiteDiario: number | null;
  limiteTexto: string;
}

export const CONCHINHAS_REGRAS: ConchinhaRegra[] = [
  { acao: 'missao_visita_3', titulo: 'Entrar 3 dias na semana', descricao: 'Acesse o site em 3 dias diferentes estando conectada.', pontos: 15, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_visita_5', titulo: 'Entrar 5 dias na semana', descricao: 'Acesse o site em 5 dias diferentes estando conectada.', pontos: 30, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_comentario_dias', titulo: 'Comentar em 3 dias diferentes', descricao: 'Comente no blog ou na roda on-line em 3 dias da semana.', pontos: 20, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_comentario_posts', titulo: 'Comentar em 3 publicações', descricao: 'Comente em 3 publicações do blog ou encontros on-line diferentes na mesma semana.', pontos: 20, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_resposta', titulo: 'Responder a outra leitora', descricao: 'Responda ao comentário de outra leitora no blog ou na roda on-line.', pontos: 5, limiteDiario: 3, limiteTexto: 'Até 3x por dia' },
  { acao: 'missao_explorar', titulo: 'Explorar o clube', descricao: 'Visite 3 seções diferentes do site na mesma semana.', pontos: 10, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_coletiva', titulo: 'Missão coletiva da semana', descricao: 'Complete a missão compartilhada da semana; o progresso é verificado automaticamente.', pontos: 30, limiteDiario: null, limiteTexto: '1x por semana' },
  { acao: 'missao_tres_semanas', titulo: 'Participar em 3 semanas do mês', descricao: 'Participe do clube em três semanas diferentes do mês.', pontos: 40, limiteDiario: null, limiteTexto: '1x por mês' },
  { acao: 'missao_anotacao_livro', titulo: 'Anotar sobre o livro do mês', descricao: 'Publique suas impressões na categoria Livro do Mês do blog.', pontos: 15, limiteDiario: null, limiteTexto: '1x por mês' },
  { acao: 'missao_resenha_livro', titulo: 'Resenhar o livro do mês', descricao: 'Publique na categoria Resenha do Livro do Mês. O livro precisa estar cadastrado.', pontos: 25, limiteDiario: null, limiteTexto: 'Bônus 1x por livro' },
  { acao: 'missao_voto_comentario', titulo: 'Votar e comentar sua escolha', descricao: 'Vote e comente no blog em uma publicação da categoria Minha escolha na votação enquanto seu voto estiver registrado.', pontos: 20, limiteDiario: null, limiteTexto: '1x por votação' },
  { acao: 'missao_roda_reflexao', titulo: 'Participar da roda e deixar reflexão', descricao: 'Escolha o encontro ao entrar na fila, publique uma reflexão e aguarde a confirmação da administração.', pontos: 25, limiteDiario: null, limiteTexto: 'Bônus 1x por encontro' },
  {
    acao: 'missao_leituras_mes',
    titulo: 'Compartilhar leituras do mês',
    descricao: 'Publique no blog na categoria Leituras do Mês, inclusive livros fora da leitura do clube. Bônus além dos pontos da publicação.',
    pontos: 20,
    limiteDiario: null,
    limiteTexto: 'Bônus 1x por semana',
  },
  {
    acao: 'missao_livros_favoritos',
    titulo: 'Compartilhar livro favorito',
    descricao: 'Publique no blog na categoria Livros Favoritos. Bônus além dos pontos da publicação.',
    pontos: 20,
    limiteDiario: null,
    limiteTexto: 'Bônus 1x por semana',
  },
  {
    acao: 'login_diario',
    titulo: 'Check-in Diário no Clube',
    descricao: 'Acessar o site com sua conta conectada para acompanhar as novidades do dia.',
    pontos: 5,
    limiteDiario: 1,
    limiteTexto: '1x por dia',
  },
  {
    acao: 'comentario',
    titulo: 'Comentar no Blog ou Roda',
    descricao: 'Primeiro comentário do dia em cada publicação: 10 no último domingo do mês (exceto dezembro), 5 nos demais dias.',
    pontos: 5,
    limiteDiario: 5,
    limiteTexto: '1x por publicação · Até 5x por dia',
  },
  {
    acao: 'curtida_blog',
    titulo: 'Curtir Post das Colegas',
    descricao: 'Curtir publicações de outras leitoras identificadas. Posts antigos sem autora identificada não pontuam. Ao descurtir, os pontos são retirados, sem liberar o limite diário.',
    pontos: 5,
    limiteDiario: 5,
    limiteTexto: 'Até 5x por dia',
  },
  {
    acao: 'post_blog',
    titulo: 'Escrever Resenha ou Dica',
    descricao: 'Publicar uma resenha de livro ou dica literária em "A gente falou na roda".',
    pontos: 30,
    limiteDiario: 2,
    limiteTexto: 'Até 2x por dia',
  },
  {
    acao: 'votacao',
    titulo: 'Votar no Livro do Mês',
    descricao: 'Escolher sua opção favorita em "O livro deste mês será:".',
    pontos: 15,
    limiteDiario: null,
    limiteTexto: '1x por rodada',
  },
  {
    acao: 'sorteio',
    titulo: 'Participar de Eu Vou Ganhar',
    descricao: 'Colocar seu nome na urna do mimo do mês.',
    pontos: 10,
    limiteDiario: 1,
    limiteTexto: '1x por sorteio',
  },
  {
    acao: 'roda_vozes',
    titulo: 'Quero falar na roda',
    descricao: 'Entrar na fila de partilha para compartilhar sua voz na roda.',
    pontos: 20,
    limiteDiario: 1,
    limiteTexto: '1x por mês',
  },
  {
    acao: 'roda_online_reflexao',
    titulo: 'Reflexão na Roda On-line',
    descricao: 'Deixar sua reflexão literária nos encontros da Roda On-line.',
    pontos: 15,
    limiteDiario: 3,
    limiteTexto: 'Até 3x por dia',
  },
  {
    acao: 'evento_rsvp',
    titulo: 'Confirmar Presença em Evento',
    descricao: 'Clicar em "Vou!" na página de Eventos para confirmar sua presença.',
    pontos: 15,
    limiteDiario: 3,
    limiteTexto: '1x por evento · Até 3x por dia',
  },
  {
    acao: 'perfil_foto',
    titulo: 'Colocar Foto no Perfil',
    descricao: 'Personalizar seu perfil com uma fotinha para aparecer no Ranking.',
    pontos: 20,
    limiteDiario: 1,
    limiteTexto: 'Bônus único',
  },
  {
    acao: 'curtida_comentario',
    titulo: 'Curtir Comentário de Colega',
    descricao: 'Apoiar comentários de outras leitoras identificadas. Curtidas no próprio comentário não geram pontos.',
    pontos: 2,
    limiteDiario: 5,
    limiteTexto: 'Até 5x por dia',
  },
];

export interface SeloLeitora {
  codigo: 'pe-na-areia' | 'onda-leitora' | 'mergulho-literario' | 'perola-do-clube' | 'sereia-da-leitura';
  nome: string;
  minimo: number;
  descricao: string;
}

export const CONCHINHAS_SELOS: SeloLeitora[] = [
  {
    codigo: 'pe-na-areia',
    nome: 'Pé na Areia',
    minimo: 0,
    descricao: 'Acabou de chegar na nossa praia literária.',
  },
  {
    codigo: 'onda-leitora',
    nome: 'Onda Leitora',
    minimo: 50,
    descricao: 'Já acompanha o ritmo das conversas e leituras.',
  },
  {
    codigo: 'mergulho-literario',
    nome: 'Mergulho Literário',
    minimo: 150,
    descricao: 'Participa com frequência das votações e comentários.',
  },
  {
    codigo: 'perola-do-clube',
    nome: 'Pérola do Clube',
    minimo: 350,
    descricao: 'Presença marcante nas resenhas, rodas e interações.',
  },
  {
    codigo: 'sereia-da-leitura',
    nome: 'Sereia da Leitura',
    minimo: 700,
    descricao: 'Reconhecimento máximo pela sua participação no Clube!',
  },
];

export function getSeloPorConchinhas(total: number): SeloLeitora {
  let atual = CONCHINHAS_SELOS[0];
  for (const selo of CONCHINHAS_SELOS) {
    if (total >= selo.minimo) atual = selo;
  }
  return atual;
}

export function getProximoSelo(total: number): SeloLeitora | null {
  return CONCHINHAS_SELOS.find((s) => s.minimo > total) ?? null;
}

export function getDiaBrasilia(date: Date = new Date()): string {
  return diaBrasilia(date);
}

export function saldoPaginasSql(date = new Date()) {
  const { inicio, fim } = periodoPaginas(date);
  return sql<number>`MAX(0, COALESCE((SELECT SUM(e.pontos) FROM conchinhas_extrato e
    WHERE e.colaboradora_id = "colaboradoras"."id" AND e.dia_ref >= ${inicio} AND e.dia_ref < ${fim}), 0))`;
}

export async function getSaldoPaginas(id: string, date = new Date()): Promise<number> {
  const [user] = await db.select({ saldo: saldoPaginasSql(date) })
    .from(colaboradoras).where(eq(colaboradoras.id, id)).limit(1);
  if (!user) throw new Error('Leitora não encontrada para cálculo de páginas.');
  return user.saldo;
}

let schemaEnsured = false;

export async function ensureConchinhasSchema() {
  if (schemaEnsured) return;
  try {
    const colabCols = await writeClient.execute("PRAGMA table_info('colaboradoras')");
    const hasConchinhas =
      Array.isArray(colabCols.rows) &&
      colabCols.rows.some((r: any) => r?.name === 'conchinhas');
    if (!hasConchinhas) {
      try {
        await writeClient.execute('ALTER TABLE colaboradoras ADD COLUMN conchinhas integer DEFAULT 0 NOT NULL');
      } catch (error) {
        const current = await writeClient.execute("PRAGMA table_info('colaboradoras')");
        if (!current.rows.some((row) => row.name === 'conchinhas')) throw error;
      }
    }

    await writeClient.execute(`
      CREATE TABLE IF NOT EXISTS conchinhas_extrato (
        id text PRIMARY KEY NOT NULL,
        colaboradora_id text REFERENCES colaboradoras(id) ON DELETE CASCADE,
        email text NOT NULL,
        acao text NOT NULL,
        descricao text NOT NULL,
        pontos integer NOT NULL,
        dia_ref text NOT NULL,
        created_at integer DEFAULT (cast(strftime('%s', 'now') as int))
      )
    `);
    schemaEnsured = true;
  } catch (err) {
    console.error('Erro ao garantir schema de conchinhas:', err);
    throw err;
  }
}

export async function concederConchinhas(params: {
  email?: string | null;
  acao: ConchinhaAcao;
  descricao?: string;
  pontosCustom?: number;
}): Promise<{ awarded: boolean; pontos: number; saldo?: number }> {
  try {
    const emailLimpo = params.email?.trim().toLowerCase();
    if (!emailLimpo) return { awarded: false, pontos: 0 };

    await ensureConchinhasSchema();

    const [user] = await db
      .select({ id: colaboradoras.id, email: colaboradoras.email })
      .from(colaboradoras)
      .where(sql`LOWER(${colaboradoras.email}) = ${emailLimpo}`)
      .limit(1);

    if (!user) return { awarded: false, pontos: 0 };

    const agora = new Date();
    const diaRef = getDiaBrasilia(agora);
    if (diaRef < '2027-01-01') return { awarded: false, pontos: 0, saldo: 0 };

    const regra = CONCHINHAS_REGRAS.find((r) => r.acao === params.acao);
    let pontos = params.pontosCustom ?? (params.acao === 'comentario' ? pontosComentario(agora) : regra?.pontos ?? 0);
    if (pontos === 0) return { awarded: false, pontos: 0 };

    const saldoAtual = await getSaldoPaginas(user.id, agora);
    if (pontos < 0) pontos = Math.max(pontos, -saldoAtual);
    if (pontos === 0) return { awarded: false, pontos: 0, saldo: saldoAtual };

    const mensal = params.acao === 'roda_vozes' || params.acao === 'sorteio';
    const inicioLimite = mensal ? `${diaRef.slice(0, 7)}-01` : diaRef;
    const fimData = new Date(`${inicioLimite}T00:00:00Z`);
    if (mensal) fimData.setUTCMonth(fimData.getUTCMonth() + 1);
    else fimData.setUTCDate(fimData.getUTCDate() + 1);
    const fimLimite = fimData.toISOString().slice(0, 10);
    const insert = await writeClient.execute({
      sql: `INSERT INTO conchinhas_extrato (id, colaboradora_id, email, acao, descricao, pontos, dia_ref)
        SELECT ?, ?, ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM conchinhas_extrato
          WHERE colaboradora_id = ? AND acao = ?
            AND (? = 'perfil_foto' OR (dia_ref >= ? AND dia_ref < ?))) < ?`,
      args: [
        crypto.randomUUID(), user.id, user.email, params.acao,
        params.descricao || regra?.titulo || 'Interação no clube', pontos, diaRef,
        user.id, params.acao, params.acao, inicioLimite, fimLimite, regra?.limiteDiario ?? 2147483647,
      ],
    });
    if (!insert.rowsAffected) return { awarded: false, pontos: 0, saldo: await getSaldoPaginas(user.id, agora) };

    return { awarded: true, pontos, saldo: await getSaldoPaginas(user.id, agora) };
  } catch (err) {
    console.error('[conchinhas] erro ao conceder:', err);
    return { awarded: false, pontos: 0 };
  }
}
