import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.join(process.cwd(), 'public');
const logo = await readFile(path.join(publicDir, 'logo-clube-leitoras-completa.png'));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#86c7c6"/>
  <circle cx="1120" cy="85" r="270" fill="#d5efed" opacity=".7"/>
  <path d="M0 555 C260 620 520 520 780 575 C980 615 1110 550 1200 570 V630 H0Z" fill="#f2faf9"/>
  <rect x="74" y="103" width="1052" height="424" rx="34" fill="#fff" stroke="#d5efed" stroke-width="4"/>
  <rect x="133" y="196" width="238" height="238" rx="30" fill="#f2faf9" stroke="#cbe4e2" stroke-width="3"/>
  <image x="156" y="210" width="192" height="210" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${logo.toString('base64')}"/>
  <rect x="420" y="151" width="315" height="36" rx="18" fill="#d5efed"/>
  <g font-family="Arial, sans-serif">
    <text x="440" y="174" font-size="14" font-weight="700" letter-spacing="3" fill="#2e6f73">BRASÍLIA · DF · DESDE 2025</text>
    <text x="420" y="262" font-size="64" font-weight="800" fill="#122d34">CLUBE DAS</text>
    <text x="420" y="326" font-size="64" font-weight="800" fill="#2e6f73">LEITORAS</text>
    <text x="420" y="376" font-size="22" font-weight="600" fill="#40545b">Onde a última página é apenas o convite para um café e uma</text>
    <text x="420" y="408" font-size="22" font-weight="600" fill="#40545b">boa conversa.</text>
    <text x="420" y="464" font-size="13" font-weight="700" letter-spacing="2" fill="#2e6f73">LIVRO DO MÊS  ·  ENCONTROS E RODAS  ·  PÁGINAS LITERÁRIAS</text>
  </g>
</svg>`;

await writeFile(path.join(publicDir, 'og-image.svg'), svg);
await sharp(Buffer.from(svg)).png().toFile(path.join(publicDir, 'og-image.png'));
console.log('Imagens de compartilhamento atualizadas.');
