/** Data oficial de liberação pública: 01/01/2027 às 00:00 (Horário de Brasília). */
export const LAUNCH_AT_ISO = '2027-01-01T00:00:00-03:00';
export const LAUNCH_AT_MS = new Date(LAUNCH_AT_ISO).getTime();

/** Quando `true`, força modo manutenção mesmo após a data de lançamento. */
export const MAINTENANCE_MODE = false;

export function isSiteLockedForPublic(nowMs = Date.now()): boolean {
  if (MAINTENANCE_MODE) return true;
  return nowMs < LAUNCH_AT_MS;
}

export function buildMaintenanceHtml() {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Clube das Leitoras - Em breve</title>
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
