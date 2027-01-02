import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { db, writeClient } from '@/lib/db';
import { colaboradoras, livroDoMes } from '@/lib/db/schema';
import { sendEmail } from '@/lib/email-client';
import { isSiteLockedForPublic } from '@/lib/maintenance';
import { criarEmailNotificacao } from '@/lib/notificacao-email';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function periodoLivroAtual(now = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const parte = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  const ano = parte('year');
  const mes = parte('month');
  const dia = parte('day');
  const hora = parte('hour');
  return { ano, mes, periodo: `${ano}-${String(mes).padStart(2, '0')}`, devido: dia > 1 || hora >= 9 };
}

export function pertenceAoMesAtual(livro: { ano: number | null; num: number | null; mes: string | null }, now = new Date()) {
  const atual = periodoLivroAtual(now);
  const mes = livro.num ?? (MESES.indexOf((livro.mes ?? '').trim().toLowerCase()) + 1);
  return livro.ano === atual.ano && mes === atual.mes;
}

export async function enviarLivroDoMesSeDevido(now = new Date(), enviar = sendEmail) {
  const { ano, mes, periodo, devido } = periodoLivroAtual(now);
  if (!devido || isSiteLockedForPublic(now.getTime())) return { enviados: 0, falhas: 0 };
  if (!process.env.BREVO_API_KEY && !process.env.RESEND_API_KEY) {
    throw new Error('BREVO_API_KEY ou RESEND_API_KEY não configurada para o envio do livro do mês.');
  }

  await writeClient.execute(`CREATE TABLE IF NOT EXISTS livro_mes_notificacoes (
    periodo TEXT NOT NULL, email TEXT NOT NULL, status TEXT NOT NULL,
    atualizado_em INTEGER NOT NULL, PRIMARY KEY (periodo, email)
  )`);

  const [livro] = await db.select().from(livroDoMes)
    .where(and(eq(livroDoMes.ano, ano), or(
      eq(livroDoMes.num, mes),
      and(isNull(livroDoMes.num), sql`LOWER(TRIM(${livroDoMes.mes})) = ${MESES[mes - 1]}`),
    )))
    .orderBy(desc(livroDoMes.updatedAt), desc(livroDoMes.id)).limit(1);
  if (!livro?.livro || !livro.autora) return { enviados: 0, falhas: 0 };

  const leitoras = await db.select({ email: colaboradoras.email, name: colaboradoras.name })
    .from(colaboradoras).where(eq(colaboradoras.active, true));
  let enviados = 0;
  let falhas = 0;
  for (const leitora of leitoras) {
    const email = leitora.email.trim().toLowerCase();
    const claim = await writeClient.execute({
      sql: `INSERT INTO livro_mes_notificacoes (periodo, email, status, atualizado_em)
        VALUES (?, ?, 'enviando', ?)
        ON CONFLICT(periodo, email) DO UPDATE SET status = 'enviando', atualizado_em = excluded.atualizado_em
        WHERE livro_mes_notificacoes.status = 'falhou'`,
      args: [periodo, email, Date.now()],
    });
    if (!claim.rowsAffected) continue;
    try {
      await enviar(criarEmailNotificacao({
        secao: 'livro-do-mes', email, nome: leitora.name,
        tituloConteudo: `${livro.livro} — ${livro.autora}`, descricaoConteudo: livro.sinopse ?? '',
      }));
    } catch (error) {
      console.error('[livro-do-mes] Falha ao enviar notificação:', error);
      await writeClient.execute({
        sql: "UPDATE livro_mes_notificacoes SET status = 'falhou', atualizado_em = ? WHERE periodo = ? AND email = ?",
        args: [Date.now(), periodo, email],
      });
      falhas++;
      continue;
    }
    await writeClient.execute({
      sql: "UPDATE livro_mes_notificacoes SET status = 'enviado', atualizado_em = ? WHERE periodo = ? AND email = ?",
      args: [Date.now(), periodo, email],
    });
    enviados++;
  }
  const pendentes = await writeClient.execute({
    sql: "SELECT COUNT(*) AS total FROM livro_mes_notificacoes WHERE periodo = ? AND status = 'enviando' AND atualizado_em < ?",
    args: [periodo, Date.now() - 20 * 60 * 1000],
  });
  const interrompidos = Number(pendentes.rows[0]?.total ?? 0);
  if (interrompidos) {
    console.error(`[livro-do-mes] ${interrompidos} envio(s) interrompido(s) exigem conferência manual para evitar duplicação.`);
    falhas += interrompidos;
  }
  return { enviados, falhas };
}
