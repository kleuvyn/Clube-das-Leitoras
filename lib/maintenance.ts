/** Quando `true`, todas as páginas públicas respondem com a tela de manutenção (503). */
export const MAINTENANCE_MODE = true;

export function buildMaintenanceHtml() {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Clube das Leitoras - Em manutenção</title>
    <style>
      html, body { margin: 0; height: 100%; background: #c9a7e8; }
      body { display: flex; align-items: center; justify-content: center; }
      img { max-width: 100%; max-height: 100vh; height: auto; display: block; }
    </style>
  </head>
  <body>
    <img src="/manutencao.png" alt="Voltamos em janeiro - Spoiler - Clube das Leitoras" />
  </body>
</html>`;
}
