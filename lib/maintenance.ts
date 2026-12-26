/** Data oficial de liberação pública: 01/01/2027 às 00:00 (Horário de Brasília). */
export const LAUNCH_AT_ISO = '2027-01-01T00:00:00-03:00';
export const LAUNCH_AT_MS = new Date(LAUNCH_AT_ISO).getTime();

/** Quando `true`, força modo manutenção mesmo após a data de lançamento. */
export const MAINTENANCE_MODE = true;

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
  const ogImageUrl = `${origin}/og-image.png?v=2027`;
  const title = 'Clube das Leitoras';
  const description =
    'Onde a última página é apenas o convite para um café e uma boa conversa. Livro do mês, encontros em Brasília e rodas de leitura.';

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#86C7C6" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Clube das Leitoras" />
    <meta name="robots" content="noindex" />
    <title>${title} - Em breve</title>
    <meta name="description" content="${description}" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" type="image/png" sizes="192x192" href="/pwa-icon-192.png?v=2027" />
    <link rel="apple-touch-icon" sizes="180x180" href="/pwa-icon-180.png?v=2027" />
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
      * { box-sizing: border-box; }
      html { min-height: 100%; background: #F2FAF9; }
      body {
        margin: 0;
        min-height: 100vh;
        min-height: 100dvh;
        color: #122D34;
        font-family: system-ui, -apple-system, sans-serif;
        background:
          radial-gradient(circle at 5% 10%, #D5EFED 0, transparent 26rem),
          radial-gradient(circle at 95% 85%, #D5EFED 0, transparent 24rem),
          #F2FAF9;
      }
      .page {
        min-height: 100vh;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: 28px clamp(20px, 5vw, 72px);
      }
      .header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
      .brand { display: flex; align-items: center; gap: 12px; }
      .brand img { display: block; width: 48px; height: 48px; object-fit: contain; }
      .brand-name { font-size: 15px; font-weight: 800; line-height: 1.15; }
      .brand-name span { display: block; color: #2E6F73; }
      .location {
        color: #2E6F73;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.18em;
        text-transform: uppercase;
      }
      main { flex: 1; display: grid; place-items: center; padding: 48px 0; }
      .card {
        position: relative;
        overflow: hidden;
        width: min(100%, 760px);
        padding: clamp(32px, 7vw, 72px);
        border: 1px solid rgba(46, 111, 115, 0.18);
        border-radius: 32px;
        background: rgba(255, 255, 255, 0.84);
        box-shadow: 0 24px 80px rgba(18, 45, 52, 0.08);
        text-align: center;
      }
      .card::before, .card::after {
        position: absolute;
        width: 180px;
        height: 180px;
        border: 1px solid rgba(46, 111, 115, 0.12);
        border-radius: 50%;
        content: "";
        pointer-events: none;
      }
      .card::before { top: -105px; left: -70px; }
      .card::after { right: -80px; bottom: -100px; }
      .icon {
        display: grid;
        place-items: center;
        width: 64px;
        height: 64px;
        margin: 0 auto 24px;
        border-radius: 20px;
        color: #2E6F73;
        background: #D5EFED;
      }
      .eyebrow {
        margin: 0 0 18px;
        color: #2E6F73;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.22em;
        text-transform: uppercase;
      }
      h1 {
        margin: 0;
        font-size: clamp(40px, 8vw, 72px);
        font-weight: 800;
        letter-spacing: -0.055em;
        line-height: 1.03;
      }
      h1 span { color: #2E6F73; }
      .message {
        max-width: 460px;
        margin: 22px auto 28px;
        color: rgba(18, 45, 52, 0.75);
        font-size: clamp(15px, 2.5vw, 17px);
        line-height: 1.7;
      }
      .date {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px;
        border: 1px solid rgba(46, 111, 115, 0.18);
        border-radius: 999px;
        color: #2E6F73;
        background: #F2FAF9;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .date::before { width: 8px; height: 8px; border-radius: 50%; background: #86C7C6; content: ""; }
      .footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
      .footer p { margin: 0; color: rgba(18, 45, 52, 0.58); font-size: 12px; }
      .admin-link {
        flex-shrink: 0;
        padding: 10px 14px;
        border: 1px solid rgba(46, 111, 115, 0.2);
        border-radius: 999px;
        color: #2E6F73;
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        text-decoration: none;
        transition: background 0.2s, color 0.2s;
      }
      .admin-link:hover { color: #fff; background: #2E6F73; }
      .admin-link:focus-visible { outline: 3px solid #2E6F73; outline-offset: 3px; }
      @media (max-width: 480px) {
        .page { padding: 20px; }
        .brand img { width: 42px; height: 42px; }
        .location { font-size: 9px; }
        main { padding: 36px 0; }
        .card { border-radius: 26px; }
        .footer p { max-width: 170px; line-height: 1.5; }
      }
    </style>
  </head>
  <body>
    <div class="page">
      <header class="header">
        <div class="brand">
          <img src="/logo-clube-leitoras-completa.png" alt="" width="48" height="48" />
          <div class="brand-name">Clube das <span>Leitoras</span></div>
        </div>
        <span class="location">Brasília · DF</span>
      </header>
      <main>
        <section class="card" aria-labelledby="maintenance-title">
          <div class="icon" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 7c-2-2-5-2.5-9-2v13c4-.5 7 0 9 2m0-13c2-2 5-2.5 9-2v13c-4-.5-7 0-9 2m0-13v13" />
            </svg>
          </div>
          <p class="eyebrow">Um novo capítulo está chegando</p>
          <h1 id="maintenance-title">Voltamos em <span>janeiro.</span></h1>
          <p class="message">Estamos preparando um cantinho especial para nossas próximas leituras, encontros e boas conversas.</p>
          <p class="date"><time datetime="2027-01-01T00:00:00-03:00">1º de janeiro de 2027</time> · 00h</p>
        </section>
      </main>
      <footer class="footer">
        <p>Até breve, com carinho. Clube das Leitoras</p>
        <a class="admin-link" href="/login">Acesso Admin</a>
      </footer>
    </div>
  </body>
</html>`;
}
