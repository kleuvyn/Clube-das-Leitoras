import { db } from './db';
import { colaboradoras } from './db/schema';
import { eq, and } from 'drizzle-orm';
import type { EmailMessage } from './email-client';

function getFromAddress() {
  const fromEnv = process.env.BREVO_FROM?.trim() ?? process.env.RESEND_FROM?.trim();
  if (fromEnv) {
    const m = fromEnv.match(/^([^<>]+)<\s*([^<>@\s]+@[^<>@\s]+\.[^<>@\s]+)\s*>$/);
    if (m) {
      const name = m[1].trim();
      const email = m[2].toLowerCase();
      return `${name} <${email}>`;
    }
  }
  return 'Clube das Leitoras <onboarding@resend.dev>';
}

export type SecaoNotificacao = 'dicas' | 'livro-do-mes' | 'cronograma' | 'rodaonline' | 'leitura' | 'podcast' | 'eventos' | 'votacao';

const CONFIG: Record<SecaoNotificacao, {
  cor: string;
  emoji: string;
  titulo: string;
  intro: string;
  subject: string;
  path: string;
}> = {
  'dicas': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Novidade em A gente falou na roda!',
    intro: 'Tem resenha e conversa nova esperando por você no blog do clube. Venha ler e deixar o seu comentário!',
    subject: 'Novidade em A gente falou na roda — Clube das Leitoras',
    path: '/a-gente-falou-na-roda',
  },
  'livro-do-mes': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'O Livro do Mês chegou!',
    intro: 'Escolhemos a nossa próxima leitura! Mal podemos esperar para mergulharmos juntas nessa história.',
    subject: 'O Livro do Mês chegou — Clube das Leitoras',
    path: '/livros-do-mes',
  },
  'cronograma': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Novidade no Clube!',
    intro: 'Tem novidade especial esperando por você no portal do Clube das Leitoras.',
    subject: 'Novidade no Clube das Leitoras',
    path: '/livros-do-mes',
  },
  'rodaonline': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Nova Roda On-line criada!',
    intro: 'Uma nova Roda On-line foi criada e você está convidada para conversar e refletir conosco.',
    subject: 'Nova Roda On-line — Clube das Leitoras',
    path: '/roda-on-line',
  },
  'leitura': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Novidade no Caderno de Leitura!',
    intro: 'Um novo espaço de reflexões e anotações está esperando por você no clube.',
    subject: 'Novidade no Caderno de Leitura — Clube das Leitoras',
    path: '/leitura',
  },
  'podcast': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Novo episódio no Clube!',
    intro: 'Tem novidade no ar! Coloque o fone e venha ouvir com a gente.',
    subject: 'Novo episódio — Clube das Leitoras',
    path: '/podcast',
  },
  'eventos': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'Novo encontro na agenda!',
    intro: 'Um novo encontro foi criado no Clube das Leitoras! Confirme sua presença na página de Eventos.',
    subject: 'Novo encontro — Clube das Leitoras',
    path: '/eventos',
  },
  'votacao': {
    cor: '#2E6F73',
    emoji: '',
    titulo: 'O livro deste mês será: votação aberta!',
    intro: 'Chegou a hora de escolher juntas! Vote na sua opção favorita (1 voto por perfil).',
    subject: 'O livro deste mês será: vote agora!',
    path: '/o-livro-deste-mes-sera',
  },
};

export function gerarHtmlNotificacao(params: {
  nomeDestinataria: string;
  cor: string;
  tituloSecao: string;
  intro: string;
  tituloConteudo: string;
  descricaoConteudo: string;
  urlDestino: string;
  siteUrl: string;
}): string {
  const { nomeDestinataria, tituloSecao, intro, tituloConteudo, descricaoConteudo, urlDestino, siteUrl } = params;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${tituloSecao}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F2FAF9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#122D34;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #CBE4E2;box-shadow:0 20px 50px rgba(18,45,52,0.08);">
    <tr>
      <td style="background-color:#122D34;padding:12px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:10px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:#86C7C6;">
              BRASÍLIA · DF
            </td>
            <td align="right" style="font-size:10px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:#FFFFFF;">
              NOVIDADE NO CLUBE
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td style="background-color:#86C7C6;padding:30px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td width="76" valign="middle" style="padding-right:18px;">
              <div style="width:68px;height:68px;background-color:#FFFFFF;border-radius:18px;border:3px solid #D5EFED;text-align:center;line-height:68px;">
                <img src="${siteUrl}/logo-clube-leitoras-completa.png" alt="Clube das Leitoras" width="46" style="display:inline-block;vertical-align:middle;width:46px;height:auto;" />
              </div>
            </td>
            <td valign="middle">
              <span style="display:inline-block;background-color:#FFFFFF;color:#2E6F73;font-size:9px;font-weight:800;letter-spacing:2px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:10px;">
                Informativo do Clube
              </span>
              <h1 style="margin:0;font-size:24px;line-height:1.15;font-weight:800;color:#122D34;letter-spacing:-0.4px;">
                ${tituloSecao}
              </h1>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td width="65%" style="height:6px;background-color:#D5EFED;font-size:0;line-height:0;">&nbsp;</td>
            <td width="35%" style="height:6px;background-color:#F7F1E6;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td style="padding:34px 32px 28px;font-size:15px;line-height:1.75;color:#122D34;text-align:left;">
        <p style="margin:0 0 12px;font-weight:700;color:#2E6F73;">Querida ${nomeDestinataria},</p>
        <p style="margin:0 0 22px;">${intro}</p>

        <div style="background-color:#F7F1E6;border-left:4px solid #2E6F73;border-radius:0 16px 16px 0;padding:18px 22px;margin:0 0 26px;">
          <p style="font-size:17px;font-weight:800;color:#122D34;margin:0 0 6px;line-height:1.35;">
            ${tituloConteudo}
          </p>
          ${descricaoConteudo ? `<p style="font-size:13px;color:#2E6F73;margin:0;line-height:1.65;">${descricaoConteudo}</p>` : ''}
        </div>

        <div>
          <a href="${urlDestino}" style="display:inline-block;background-color:#122D34;color:#FFFFFF !important;text-decoration:none;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:2.2px;padding:15px 30px;border-radius:999px;">
            Ver no Clube &rarr;
          </a>
        </div>
      </td>
    </tr>

    <tr>
      <td style="background-color:#F2FAF9;padding:22px 32px;border-top:1px solid #D5EFED;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:12px;color:#2E6F73;font-weight:700;">
              Com carinho, <strong style="color:#122D34;">Gabi Artemis</strong>
            </td>
            <td align="right" style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#2E6F73;">
              Clube das Leitoras · Brasília
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function criarEmailNotificacao(params: {
  secao: SecaoNotificacao;
  email: string;
  nome: string | null;
  tituloConteudo: string;
  descricaoConteudo?: string;
}): EmailMessage {
  const cfg = CONFIG[params.secao];
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://clubedasleitoras.com.br';
  return {
    from: getFromAddress(),
    to: params.email,
    subject: cfg.subject,
    html: gerarHtmlNotificacao({
      nomeDestinataria: (params.nome ?? 'Leitora').split(' ')[0],
      cor: cfg.cor,
      tituloSecao: cfg.titulo,
      intro: cfg.intro,
      tituloConteudo: params.tituloConteudo,
      descricaoConteudo: params.descricaoConteudo ?? '',
      urlDestino: `${siteUrl}${cfg.path}`,
      siteUrl,
    }),
  };
}

const SECOES_COM_EMAIL_PERMITIDO = new Set<SecaoNotificacao>(['dicas', 'livro-do-mes']);

/**
 * Envia email de notificação para todas as leitoras ativas
 * quando um novo conteúdo é publicado em uma seção permitida (`dicas` ou `livro-do-mes`).
 * Fire-and-forget: não bloqueia a resposta da API.
 */
export async function notificarLeitoras(params: {
  secao: SecaoNotificacao;
  tituloConteudo: string;
  descricaoConteudo?: string;
}) {
  const { secao, tituloConteudo, descricaoConteudo = '' } = params;
  if (!SECOES_COM_EMAIL_PERMITIDO.has(secao)) {
    return false;
  }

  // Envia notificações em massa usando o cliente central (`lib/email-client`) — Brevo com fallback para Resend
  const apiKey = process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn('[notificacao] BREVO_API_KEY e RESEND_API_KEY não configuradas. Notificações em massa não serão enviadas.');
    return false;
  }
  try {
    const leitoras = await db
      .select({ email: colaboradoras.email, name: colaboradoras.name })
      .from(colaboradoras)
      .where(and(eq(colaboradoras.active, true)));

    if (!leitoras.length) {
      console.warn('[notificacao] Nenhuma leitora ativa encontrada em colaboradoras. Nenhum e-mail será enviado.');
      return false;
    }

    const effectiveFrom = getFromAddress();
    const emails = leitoras.map((l) => criarEmailNotificacao({
      secao, email: l.email, nome: l.name, tituloConteudo, descricaoConteudo,
    }));

    console.log(`[notificacao] Preparando envio de ${emails.length} emails para a seção '${secao}' (from: ${effectiveFrom}).`);

    // Envia em lotes via o cliente central (Brevo)
    const { sendBatch } = await import('@/lib/email-client');
    for (let i = 0; i < emails.length; i += 100) {
      await sendBatch(emails.slice(i, i + 100));
    }

    console.log(`[notificacao] ${emails.length} emails enviados — seção: ${secao}`);
    return true;
  } catch (err) {
    console.error('[notificacao] Erro ao enviar notificações:', err);
    return false;
  }
}
