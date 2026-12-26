/**
 * Utilitário para evitar Injeção de Código nos e-mails
 */
function escapeHtml(s: string) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const LOGO_FILENAME = 'logo-clube-leitoras-completa.png';

function getLogoSrc(siteUrl: string) {
  const normalizedUrl = (siteUrl || 'https://clubedasleitoras.com.br').trim().replace(/\/+$/, '');
  try {
    return new URL(LOGO_FILENAME, normalizedUrl).toString();
  } catch {
    return `https://clubedasleitoras.com.br/${LOGO_FILENAME}`;
  }
}

function renderEditorialEmail(params: {
  eyebrow: string;
  title: string;
  subtitle: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  siteUrl: string;
}) {
  const { eyebrow, title, subtitle, bodyHtml, ctaLabel, ctaUrl, siteUrl } = params;
  const logoSrc = getLogoSrc(siteUrl);

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#F2FAF9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#122D34;-webkit-font-smoothing:antialiased;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #CBE4E2;box-shadow:0 20px 50px rgba(18,45,52,0.08);">
    <!-- Micro-barra superior -->
    <tr>
      <td style="background-color:#122D34;padding:12px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:10px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:#86C7C6;">
              BRASÍLIA · DF
            </td>
            <td align="right" style="font-size:10px;font-weight:800;letter-spacing:2.5px;text-transform:uppercase;color:#FFFFFF;">
              CLUBE DAS LEITORAS
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Hero Editorial Aqua Splash -->
    <tr>
      <td style="background-color:#86C7C6;padding:30px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td width="76" valign="middle" style="padding-right:18px;">
              <div style="width:68px;height:68px;background-color:#FFFFFF;border-radius:18px;border:3px solid #D5EFED;text-align:center;line-height:68px;">
                <img src="${logoSrc}" alt="Clube das Leitoras" width="46" style="display:inline-block;vertical-align:middle;width:46px;height:auto;" />
              </div>
            </td>
            <td valign="middle">
              <span style="display:inline-block;background-color:#FFFFFF;color:#2E6F73;font-size:9px;font-weight:800;letter-spacing:2px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:10px;">
                ${escapeHtml(eyebrow)}
              </span>
              <h1 style="margin:0;font-size:26px;line-height:1.1;font-weight:800;color:#122D34;letter-spacing:-0.4px;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin:6px 0 0;font-size:13px;font-weight:600;color:#122D34;opacity:0.8;">
                ${escapeHtml(subtitle)}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Faixa geométrica bicolor (Espuma + Areia) -->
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

    <!-- Corpo editorial -->
    <tr>
      <td style="padding:34px 32px 28px;font-size:15px;line-height:1.75;color:#122D34;text-align:left;">
        ${bodyHtml}
        ${
          ctaLabel && ctaUrl
            ? `<div style="margin-top:26px;">
                <a href="${ctaUrl}" style="display:inline-block;background-color:#122D34;color:#FFFFFF !important;text-decoration:none;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:2.2px;padding:15px 30px;border-radius:999px;">
                  ${escapeHtml(ctaLabel)} &rarr;
                </a>
              </div>`
            : ''
        }
      </td>
    </tr>

    <!-- Rodapé Editorial -->
    <tr>
      <td style="background-color:#F2FAF9;padding:22px 32px;border-top:1px solid #D5EFED;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:12px;color:#2E6F73;font-weight:700;">
              Com carinho, <strong style="color:#122D34;">Gabi Artemis</strong>
            </td>
            <td align="right" style="font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#2E6F73;">
              Onde a última página é o começo
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * 1. CARTA: INSCRIÇÃO EM ANÁLISE
 */
export function cartaInscricaoEmAnalise(params: { nome: string; tipo: string; data: string; resumoHtml?: string; siteUrl?: string }) {
  const { nome, tipo, data, resumoHtml = '', siteUrl = 'https://clubedasleitoras.com.br' } = params;
  const bodyHtml = `
    <p style="margin:0 0 14px;">Olá, <strong>${escapeHtml(nome)}</strong>!</p>
    <p style="margin:0 0 14px;">Recebemos a sua solicitação para <strong>${escapeHtml(tipo)}</strong> enviada em <strong>${escapeHtml(data)}</strong>.</p>
    <p style="margin:0 0 18px;">Ela já está com a nossa curadoria para uma leitura atenta e carinhosa.</p>
    ${
      resumoHtml
        ? `<div style="background-color:#F7F1E6;border-left:4px solid #2E6F73;border-radius:0 14px 14px 0;padding:16px 20px;margin:20px 0;font-size:13px;line-height:1.65;color:#122D34;">
            ${resumoHtml}
          </div>`
        : ''
    }
    <p style="margin:0;">Em breve enviaremos um novo e-mail com a confirmação.</p>
  `;
  return renderEditorialEmail({
    eyebrow: 'Correspondência Oficial',
    title: 'Inscrição Recebida',
    subtitle: 'Sua solicitação está em análise na curadoria.',
    bodyHtml,
    ctaLabel: 'Visitar o Clube',
    ctaUrl: siteUrl,
    siteUrl,
  });
}

/**
 * 2. CARTA: APROVAÇÃO COM SENHA
 */
export function cartaAprovacaoComSenha(params: { nome: string; email: string; senha: string; siteUrl?: string }) {
  const { nome, email, senha, siteUrl = 'https://clubedasleitoras.com.br' } = params;
  const bodyHtml = `
    <p style="margin:0 0 14px;">Olá, <strong>${escapeHtml(nome)}</strong>! É uma alegria confirmar sua entrada no <strong>Clube das Leitoras</strong>.</p>
    <p style="margin:0 0 18px;">Suas credenciais de acesso foram geradas abaixo:</p>
    <div style="background-color:#F2FAF9;border:1px solid #86C7C6;border-radius:16px;padding:20px 22px;margin:18px 0;">
      <p style="margin:0 0 10px;font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#2E6F73;">
        E-mail de Acesso
      </p>
      <p style="margin:0 0 16px;font-size:15px;font-weight:800;color:#122D34;">
        ${escapeHtml(email)}
      </p>
      <p style="margin:0 0 8px;font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:#2E6F73;">
        Senha Temporária
      </p>
      <p style="margin:0;font-family:monospace;font-size:18px;font-weight:800;color:#122D34;background-color:#FFFFFF;display:inline-block;padding:8px 16px;border-radius:10px;border:1px solid #CBE4E2;">
        ${escapeHtml(senha)}
      </p>
    </div>
    <p style="margin:0;font-size:13px;color:#2E6F73;">
      Por segurança, o sistema solicitará a definição da sua senha definitiva no primeiro acesso.
    </p>
  `;
  return renderEditorialEmail({
    eyebrow: 'Acesso Liberado',
    title: 'Seja Bem-vinda',
    subtitle: 'O portal do clube já está aberto para você.',
    bodyHtml,
    ctaLabel: 'Entrar no Clube',
    ctaUrl: `${siteUrl}/login`,
    siteUrl,
  });
}

/**
 * 3. CARTA: APROVAÇÃO SIMPLES (Parceiros/Empreendedoras/Escritoras)
 */
export function cartaAprovacaoSimples(params: { nome: string; tipo: string; siteUrl?: string }) {
  const { nome, tipo, siteUrl = 'https://clubedasleitoras.com.br' } = params;
  const bodyHtml = `
    <p style="margin:0 0 14px;">Olá, <strong>${escapeHtml(nome)}</strong>!</p>
    <p style="margin:0 0 18px;">Temos uma ótima notícia: sua solicitação como <strong>${escapeHtml(tipo)}</strong> foi aprovada e já faz parte da nossa vitrine oficial.</p>
    <div style="background-color:#F7F1E6;border-left:4px solid #2E6F73;border-radius:0 14px 14px 0;padding:16px 20px;margin:18px 0;font-size:14px;font-weight:700;color:#122D34;">
      “Obrigada por florescer conosco e fortalecer nossa comunidade literária em Brasília.”
    </div>
  `;
  return renderEditorialEmail({
    eyebrow: 'Solicitação Aprovada',
    title: 'Tudo Pronto!',
    subtitle: 'Sua participação já está ativa no site.',
    bodyHtml,
    ctaLabel: 'Ver no Site',
    ctaUrl: siteUrl,
    siteUrl,
  });
}

/**
 * 4. CARTA: CARTEIRINHA DISPONÍVEL
 */
export function cartaCarteirinhaDisponivel(params: { nome: string; cartaUrl: string; siteUrl?: string }) {
  const { nome, cartaUrl, siteUrl = 'https://clubedasleitoras.com.br' } = params;
  const bodyHtml = `
    <p style="margin:0 0 14px;">Olá, <strong>${escapeHtml(nome)}</strong>!</p>
    <p style="margin:0 0 18px;">Sua <strong>Carteirinha Digital Oficial</strong> do Clube das Leitoras foi gerada com a nova arte e já está disponível no site.</p>
    <div style="background-color:#F2FAF9;border:1px solid #86C7C6;border-radius:16px;padding:18px 20px;margin:18px 0;">
      <p style="margin:0 0 6px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:1.8px;color:#2E6F73;">
        Validade 2027 · 100% Virtual
      </p>
      <p style="margin:0;font-size:13px;color:#122D34;">
        Você pode abrir em tela cheia (frente e verso) na aba <strong>Carteirinha</strong> ou em <strong>Meu Perfil</strong> sempre que precisar apresentar na biblioteca.
      </p>
    </div>
  `;
  return renderEditorialEmail({
    eyebrow: 'Identificação Oficial',
    title: 'Carteirinha Pronta',
    subtitle: 'Seu cartão digital já pode ser apresentado.',
    bodyHtml,
    ctaLabel: 'Abrir Minha Carteirinha',
    ctaUrl: cartaUrl || `${siteUrl}/carteirinha`,
    siteUrl,
  });
}

/**
 * 5. CARTA PARA ADMIN (NOTIFICAÇÃO DE NOVO CADASTRO)
 */
export function cartaNotificacaoAdmin(params: { tipo: string; nome: string; data: string; detalhesHtml: string; siteUrl?: string }) {
  const { tipo, nome, data, detalhesHtml, siteUrl = 'https://clubedasleitoras.com.br' } = params;
  const bodyHtml = `
    <p style="margin:0 0 14px;">Uma nova solicitação de <strong>${escapeHtml(tipo)}</strong> foi enviada por <strong>${escapeHtml(nome)}</strong> em ${escapeHtml(data)}.</p>
    <div style="background-color:#F2FAF9;border-left:4px solid #2E6F73;border-radius:0 14px 14px 0;padding:16px 20px;margin:18px 0;font-size:13px;line-height:1.65;color:#122D34;">
      ${detalhesHtml}
    </div>
  `;
  return renderEditorialEmail({
    eyebrow: 'Painel da Curadoria',
    title: 'Nova Solicitação',
    subtitle: `Tipo: ${tipo}`,
    bodyHtml,
    ctaLabel: 'Revisar no Admin',
    ctaUrl: `${siteUrl}/admin`,
    siteUrl,
  });
}
