// Gera os arquivos da identidade visual em docs/marca/arquivos: símbolo, logos, Ringo em cada humor e o ícone do app.
// As cores vão escritas no próprio SVG (sem CSS), para abrir igual no Figma, no Illustrator ou no navegador.
// Uso: node scripts/marca.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SAIDA = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "marca", "arquivos");
const C = {
  cobalto: "#2350ff",
  metalClaro: "#9cb0ff", // 45% cobalto no branco
  metalEscuro: "#1938b3", // 70% cobalto no preto
  pedra: "#869fff", // 55% cobalto no branco
  marinho: "#1e3a8a",
  tinta: "#0b0b0f",
  salvia: "#e9efea",
  branco: "#ffffff",
  bochecha: "#ff7aa2",
  faisca: "#7f98ff",
};

// O símbolo: anel cobalto em metal e a pedra lapidada presa por duas garras (viewBox 24).
function simbolo({ mono } = {}) {
  const aro = mono ?? `url(#metal)`;
  const linha = mono ?? C.cobalto;
  const corpo = mono ? "none" : C.pedra;
  const mesa = mono ? "none" : C.branco;
  return `${mono ? "" : `<defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.metalClaro}"/><stop offset=".55" stop-color="${C.cobalto}"/><stop offset="1" stop-color="${C.metalEscuro}"/></linearGradient></defs>`}
  <circle cx="12" cy="14.2" r="7" fill="none" stroke="${aro}" stroke-width="3.4"/>
  ${mono ? "" : `<path d="M6.9 11.6a5.6 5.6 0 0 1 3-3" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.1" stroke-linecap="round"/>`}
  <path d="M10.2 8.4 9.4 6.6M13.8 8.4l.8-1.8" fill="none" stroke="${linha}" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M9.2 2.8h5.6l2 2.6L12 10.2 7.2 5.4Z" fill="${corpo}" stroke="${linha}" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M9.2 2.8h5.6l2 2.6H7.2Z" fill="${mesa}" fill-opacity=".85" stroke="${linha}" stroke-width=".9" stroke-linejoin="round"/>
  <path d="M10.8 2.8 10 5.4 12 10.2 14 5.4 13.2 2.8" fill="none" stroke="${linha}" stroke-width=".6" stroke-linejoin="round" opacity=".7"/>`;
}

// O logotipo: o símbolo, "RING" em Geist ExtraBold e "Hub" numa pílula cobalto (como o selo "PC" do app da RING).
function logo({ vertical = false, fundo = "claro" } = {}) {
  const tinta = fundo === "claro" ? C.tinta : C.branco;
  const mono = fundo === "mono-preto" ? C.tinta : fundo === "mono-branco" ? C.branco : undefined;
  const pilula = mono ?? (fundo === "claro" ? C.cobalto : C.branco);
  const textoPilula = mono ? (fundo === "mono-preto" ? C.branco : C.tinta) : fundo === "claro" ? C.branco : C.marinho;
  const fonte = `font-family="Geist, 'Geist Variable', Inter, system-ui, sans-serif" font-weight="800"`;
  const texto = (x, y, ancora = "start") => `<text x="${x}" y="${y}" ${fonte} font-size="44" letter-spacing="-1.6" fill="${mono ?? tinta}" text-anchor="${ancora}">RING</text>`;
  if (vertical)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 230" width="240" height="230">
  <g transform="translate(78 0) scale(3.5)">${simbolo({ mono })}</g>
  ${texto(108, 160, "end")}
  <rect x="118" y="124" width="80" height="46" rx="23" fill="${pilula}"/>
  <text x="158" y="157" ${fonte} font-size="30" letter-spacing="-.6" fill="${textoPilula}" text-anchor="middle">Hub</text>
</svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 72" width="300" height="72">
  <g transform="translate(0 4) scale(2.7)">${simbolo({ mono })}</g>
  ${texto(74, 52)}
  <rect x="196" y="16" width="80" height="46" rx="23" fill="${pilula}"/>
  <text x="236" y="49" ${fonte} font-size="30" letter-spacing="-.6" fill="${textoPilula}" text-anchor="middle">Hub</text>
</svg>`;
}

const ROSTOS = {
  calmo: `<ellipse cx="26" cy="32" rx="2.5" ry="3.3" fill="${C.tinta}"/><ellipse cx="38" cy="32" rx="2.5" ry="3.3" fill="${C.tinta}"/><circle cx="27" cy="30.6" r=".9" fill="#fff"/><circle cx="39" cy="30.6" r=".9" fill="#fff"/><path d="M28.5 38q3.5 3.4 7 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  feliz: `<path d="M23.5 32.5q2.5-3.4 5 0M35.5 32.5q2.5-3.4 5 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><path d="M27.5 37.5q4.5 5 9 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  comemorando: `<path d="M23.5 32.5q2.5-3.4 5 0M35.5 32.5q2.5-3.4 5 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><path d="M27 37h10q-1 6-5 6t-5-6Z" fill="${C.tinta}" stroke="${C.tinta}" stroke-width="2" stroke-linejoin="round"/>`,
  orgulhoso: `<path d="M23.5 32q2.5-2.6 5 0M35.5 32q2.5-2.6 5 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><path d="M29 38.2q4 2.6 7-.8" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  surpreso: `<path d="M23.5 27.4q2.5-1.4 5 0M35.5 27.4q2.5-1.4 5 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><circle cx="26" cy="32" r="2.9" fill="${C.tinta}"/><circle cx="38" cy="32" r="2.9" fill="${C.tinta}"/><circle cx="27" cy="31" r=".9" fill="#fff"/><circle cx="39" cy="31" r=".9" fill="#fff"/><ellipse cx="32" cy="40" rx="2" ry="2.4" fill="none" stroke="${C.tinta}" stroke-width="2"/>`,
  preocupado: `<path d="M23 29.4l5-1.6M41 29.4l-5-1.6" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><ellipse cx="26" cy="33" rx="2.3" ry="2.9" fill="${C.tinta}"/><ellipse cx="38" cy="33" rx="2.3" ry="2.9" fill="${C.tinta}"/><path d="M28 40q2-1.6 4 0t4 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  focado: `<path d="M23.5 29.6h5M35.5 29.6h5" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><ellipse cx="26" cy="32.6" rx="2.4" ry="1.6" fill="${C.tinta}"/><ellipse cx="38" cy="32.6" rx="2.4" ry="1.6" fill="${C.tinta}"/><path d="M29.5 39h5" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  pensando: `<ellipse cx="26" cy="32" rx="2.5" ry="3.3" fill="${C.tinta}" transform="translate(1.6 -1.8)"/><ellipse cx="38" cy="32" rx="2.5" ry="3.3" fill="${C.tinta}" transform="translate(1.6 -1.8)"/><path d="M30 39h4.5" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/>`,
  dormindo: `<path d="M23.5 32q2.5 2.2 5 0M35.5 32q2.5 2.2 5 0" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><path d="M30 39.5h4" fill="none" stroke="${C.tinta}" stroke-width="2" stroke-linecap="round"/><text x="48" y="22" font-family="Geist, system-ui, sans-serif" font-weight="700" font-size="10" fill="#5d6b8a">z</text>`,
};

function ringo(humor) {
  const bochecha = humor === "feliz" || humor === "comemorando" ? 0.55 : 0.28;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256">
  <defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.metalClaro}"/><stop offset=".5" stop-color="${C.cobalto}"/><stop offset="1" stop-color="${C.metalEscuro}"/></linearGradient></defs>
  <ellipse cx="32" cy="60" rx="14" ry="2.4" fill="#10266e" fill-opacity=".14"/>
  <circle cx="32" cy="34" r="15.5" fill="#fff"/>
  <circle cx="32" cy="34" r="19" fill="none" stroke="url(#metal)" stroke-width="7"/>
  <path d="M17.5 27a16 16 0 0 1 9-9.6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="21.5" cy="37" r="2.4" fill="${C.bochecha}" fill-opacity="${bochecha}"/><circle cx="42.5" cy="37" r="2.4" fill="${C.bochecha}" fill-opacity="${bochecha}"/>
  ${ROSTOS[humor]}
  <g stroke="#fff" stroke-width="2" stroke-linejoin="round" paint-order="stroke">
    <path d="M28.6 15.6 27.4 12.6M35.4 15.6l1.2-3" fill="none" stroke="${C.cobalto}" stroke-linecap="round"/>
    <path d="M27.4 2.6h9.2l3.4 4.4L32 15.6 24 7Z" fill="${C.pedra}"/>
    <path d="M27.4 2.6h9.2l3.4 4.4H24Z" fill="#fff" fill-opacity=".85" stroke="none"/>
    <path d="M30 2.6 28.7 7 32 15.6 35.3 7 34 2.6" fill="none" stroke="${C.cobalto}" stroke-width="1" opacity=".6"/>
  </g>
  <path d="M44 6.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" fill="${C.faisca}"/>
</svg>`;
}

// Ícone do app: o anel branco num quadrado cobalto arredondado (a pedra fica cobalto claro).
const iconeApp = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="116" fill="${C.cobalto}"/>
  <g transform="translate(88 70) scale(14)">
    <circle cx="12" cy="14.2" r="7" fill="none" stroke="#fff" stroke-width="3.2"/>
    <path d="M10.2 8.4 9.4 6.6M13.8 8.4l.8-1.8" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M9.2 2.8h5.6l2 2.6L12 10.2 7.2 5.4Z" fill="${C.metalClaro}" stroke="#fff" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M9.2 2.8h5.6l2 2.6H7.2Z" fill="#fff" stroke="#fff" stroke-width=".9" stroke-linejoin="round"/>
    <path d="M10.8 2.8 10 5.4 12 10.2 14 5.4 13.2 2.8" fill="none" stroke="${C.cobalto}" stroke-width=".6" stroke-linejoin="round" opacity=".7"/>
  </g>
</svg>`;

const arquivos = {
  "simbolo.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240">${simbolo()}</svg>`,
  "simbolo-preto.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240">${simbolo({ mono: C.tinta })}</svg>`,
  "simbolo-branco.svg": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240">${simbolo({ mono: C.branco })}</svg>`,
  "logo.svg": logo(),
  "logo-negativo.svg": logo({ fundo: "escuro" }),
  "logo-preto.svg": logo({ fundo: "mono-preto" }),
  "logo-branco.svg": logo({ fundo: "mono-branco" }),
  "logo-vertical.svg": logo({ vertical: true }),
  "logo-vertical-negativo.svg": logo({ vertical: true, fundo: "escuro" }),
  "icone-app.svg": iconeApp(),
  ...Object.fromEntries(Object.keys(ROSTOS).map((h) => [`ringo-${h}.svg`, ringo(h)])),
};

await mkdir(SAIDA, { recursive: true });
for (const [nome, conteudo] of Object.entries(arquivos)) await writeFile(join(SAIDA, nome), conteudo.trim() + "\n");
console.log(`${Object.keys(arquivos).length} arquivos em ${SAIDA}`);
