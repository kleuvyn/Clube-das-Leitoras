/** Data oficial de liberação pública: 01/01/2027 às 00:00 (Horário de Brasília). */
export const LAUNCH_AT_ISO = '2027-01-01T00:00:00-03:00';
export const LAUNCH_AT_MS = new Date(LAUNCH_AT_ISO).getTime();

/** Quando `true`, força modo manutenção mesmo após a data de lançamento. */
export const MAINTENANCE_MODE = false;

export function isSiteLockedForPublic(nowMs = Date.now()): boolean {
  if (MAINTENANCE_MODE) return true;
  return nowMs < LAUNCH_AT_MS;
}

const DEFAULT_SITE_URL = 'https://clubedasleitoras.com.br';

function resolveSiteOrigin(rawUrl?: string): string {
  const candidate = rawUrl || process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL;
  try {
    return new URL(candidate).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function buildMaintenanceHtml(siteUrl?: string) {
  const origin = resolveSiteOrigin(siteUrl);
  const ogImageUrl = `${origin}/og-image.png`;
  const title = 'Clube das Leitoras';
  const description =
    'Onde a última página é apenas o convite para um café e uma boa conversa. Livro do mês, encontros em Brasília e rodas de leitura.';

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${title} - Em breve</title>
    <meta name="description" content="${description}" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${title}" />
    <meta property="og:url" content="${origin}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${ogImageUrl}" />
    <meta property="og:image:secure_url" content="${ogImageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${ogImageUrl}" />
    <style>
      html, body { margin: 0; height: 100%; background: #c9a7e8; font-family: system-ui, -apple-system, sans-serif; }
      body { display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; }
      img { max-width: 100%; max-height: 92vh; height: auto; display: block; }
      .admin-link {
        position: fixed;
        bottom: 14px;
        right: 16px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        color: rgba(18, 45, 52, 0.55);
        background: rgba(255, 255, 255, 0.72);
        padding: 7px 14px;
        border-radius: 999px;
        text-decoration: none;
        backdrop-filter: blur(6px);
      }
      .admin-link:hover { color: #122D34; background: #ffffff; }
    </style>
  </head>
  <body>
    <img src="/manutencao.png" alt="Voltamos em janeiro - Spoiler - Clube das Leitoras" />
    <a class="admin-link" href="/login">Acesso Admin</a>
  </body>
</html>`;
}
