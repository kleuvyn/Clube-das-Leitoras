import { client, db, dbWrite } from '@/lib/db';
import { colaboradoras, conchinhasExtrato } from '@/lib/db/schema';
import { and, eq, sql } from 'drizzle-orm';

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
  {
    acao: 'login_diario',
    titulo: 'Check-in Diário no Clube',
    descricao: 'Entrar na sua conta para acompanhar novidades e leituras do dia.',
    pontos: 5,
    limiteDiario: 1,
    limiteTexto: '1x por dia',
  },
  {
    acao: 'comentario',
    titulo: 'Comentar no Blog ou Roda',
    descricao: 'Deixar comentários e respostas em "A gente falou na roda" ou nas reflexões.',
    pontos: 10,
    limiteDiario: 5,
    limiteTexto: 'Até 5x por dia',
  },
  {
    acao: 'curtida_blog',
    titulo: 'Curtir Post das Colegas',
    descricao: 'Curtir resenhas e dicas publicadas em "A gente falou na roda".',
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
    limiteDiario: 1,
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
    titulo: 'Participar da Roda de Vozes',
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
    acao: 'leitura_reflexao',
    titulo: 'Anotar no Caderno de Leitura',
    descricao: 'Compartilhar pensamentos e trechos no Caderno de Leitura.',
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
    limiteTexto: '1x por evento',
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
    descricao: 'Apoiar os comentários das leitoras nas discussões do clube.',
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
    descricao: 'Poder máximo para os lances no Leilão de Fim de Ano!',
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
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

let schemaEnsured = false;

export async function ensureConchinhasSchema() {
  if (schemaEnsured) return;
  try {
    const colabCols = await client.execute("PRAGMA table_info('colaboradoras')");
    const hasConchinhas =
      Array.isArray(colabCols.rows) &&
      colabCols.rows.some((r: any) => r?.name === 'conchinhas');
    if (!hasConchinhas) {
      await client.execute('ALTER TABLE colaboradoras ADD COLUMN conchinhas integer DEFAULT 0 NOT NULL');
    }

    await client.execute(`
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
      .select({ id: colaboradoras.id, email: colaboradoras.email, conchinhas: colaboradoras.conchinhas })
      .from(colaboradoras)
      .where(sql`LOWER(${colaboradoras.email}) = ${emailLimpo}`)
      .limit(1);

    if (!user) return { awarded: false, pontos: 0 };

    const regra = CONCHINHAS_REGRAS.find((r) => r.acao === params.acao);
    const pontos = params.pontosCustom ?? regra?.pontos ?? 0;
    if (pontos === 0) return { awarded: false, pontos: 0 };

    const diaRef = getDiaBrasilia();

    if (regra?.limiteDiario) {
      const hoje = await db
        .select({ id: conchinhasExtrato.id })
        .from(conchinhasExtrato)
        .where(
          and(
            eq(conchinhasExtrato.colaboradoraId, user.id),
            eq(conchinhasExtrato.acao, params.acao),
            eq(conchinhasExtrato.diaRef, diaRef)
          )
        );
      if (hoje.length >= regra.limiteDiario) {
        return { awarded: false, pontos: 0, saldo: user.conchinhas ?? 0 };
      }
    }

    await dbWrite.insert(conchinhasExtrato).values({
      colaboradoraId: user.id,
      email: user.email,
      acao: params.acao,
      descricao: params.descricao || regra?.titulo || 'Interação no clube',
      pontos,
      diaRef,
    });

    const novoSaldo = Math.max(0, (user.conchinhas ?? 0) + pontos);
    await dbWrite
      .update(colaboradoras)
      .set({ conchinhas: novoSaldo })
      .where(eq(colaboradoras.id, user.id));

    return { awarded: true, pontos, saldo: novoSaldo };
  } catch (err) {
    console.error('[conchinhas] erro ao conceder:', err);
    return { awarded: false, pontos: 0 };
  }
}
