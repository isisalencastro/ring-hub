// A identidade vem da RING: tudo nasce de um anel.
// - Marca: um anel cobalto com uma pedra lapidada no alto (também lê como um planeta em órbita).
// - Ringo: o mascote. O próprio anel com um rosto no miolo e a pedra no topo. Cada humor muda olhos e boca.
let n = 0;

export function marca(tamanho = 28) {
  const id = `m${++n}`;
  return `<svg class="marca" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="metal-claro"/><stop offset=".55" class="metal"/><stop offset="1" class="metal-escuro"/></linearGradient></defs>
    <circle class="marca-aro" cx="12" cy="14.2" r="7" stroke="url(#${id})"/>
    <path class="marca-brilho" d="M6.9 11.6a5.6 5.6 0 0 1 3-3"/>
    <g class="marca-pedra"><path class="marca-garra" d="M10.2 8.4 9.4 6.6M13.8 8.4l.8-1.8"/><path class="marca-pedra-corpo" d="M9.2 2.8h5.6l2 2.6L12 10.2 7.2 5.4Z"/><path class="marca-pedra-mesa" d="M9.2 2.8h5.6l2 2.6H7.2Z"/><path class="marca-pedra-faceta" d="M10.8 2.8 10 5.4 12 10.2 14 5.4 13.2 2.8"/></g>
  </svg>`;
}

const ROSTOS = {
  calmo: `<g class="ringo-olhos"><ellipse class="ringo-olho" cx="26" cy="32" rx="2.5" ry="3.3"/><ellipse class="ringo-olho" cx="38" cy="32" rx="2.5" ry="3.3"/><circle class="ringo-brilho" cx="27" cy="30.6" r=".9"/><circle class="ringo-brilho" cx="39" cy="30.6" r=".9"/></g><path class="ringo-boca" d="M28.5 38q3.5 3.4 7 0"/>`,
  feliz: `<path class="ringo-traco" d="M23.5 32.5q2.5-3.4 5 0M35.5 32.5q2.5-3.4 5 0"/><path class="ringo-boca" d="M27.5 37.5q4.5 5 9 0"/>`,
  comemorando: `<path class="ringo-traco" d="M23.5 32.5q2.5-3.4 5 0M35.5 32.5q2.5-3.4 5 0"/><path class="ringo-boca" d="M27 37h10q-1 6-5 6t-5-6Z"/>`,
  orgulhoso: `<path class="ringo-traco" d="M23.5 32q2.5-2.6 5 0M35.5 32q2.5-2.6 5 0"/><path class="ringo-boca" d="M29 38.2q4 2.6 7-.8"/>`,
  surpreso: `<path class="ringo-traco" d="M23.5 27.4q2.5-1.4 5 0M35.5 27.4q2.5-1.4 5 0"/><circle class="ringo-olho" cx="26" cy="32" r="2.9"/><circle class="ringo-olho" cx="38" cy="32" r="2.9"/><circle class="ringo-brilho" cx="27" cy="31" r=".9"/><circle class="ringo-brilho" cx="39" cy="31" r=".9"/><ellipse class="ringo-boca" cx="32" cy="40" rx="2" ry="2.4"/>`,
  preocupado: `<path class="ringo-traco" d="M23 29.4l5-1.6M41 29.4l-5-1.6"/><ellipse class="ringo-olho" cx="26" cy="33" rx="2.3" ry="2.9"/><ellipse class="ringo-olho" cx="38" cy="33" rx="2.3" ry="2.9"/><path class="ringo-boca" d="M28 40q2-1.6 4 0t4 0"/>`,
  focado: `<path class="ringo-traco" d="M23.5 29.6h5M35.5 29.6h5"/><ellipse class="ringo-olho" cx="26" cy="32.6" rx="2.4" ry="1.6"/><ellipse class="ringo-olho" cx="38" cy="32.6" rx="2.4" ry="1.6"/><path class="ringo-boca" d="M29.5 39h5"/>`,
  dormindo: `<path class="ringo-traco" d="M23.5 32q2.5 2.2 5 0M35.5 32q2.5 2.2 5 0"/><path class="ringo-boca" d="M30 39.5h4"/>`,
  pensando: `<g class="ringo-olhos"><ellipse class="ringo-olho" cx="26" cy="32" rx="2.5" ry="3.3"/><ellipse class="ringo-olho" cx="38" cy="32" rx="2.5" ry="3.3"/><circle class="ringo-brilho" cx="27" cy="30.6" r=".9"/><circle class="ringo-brilho" cx="39" cy="30.6" r=".9"/></g><path class="ringo-boca" d="M30 39h4.5"/>`,
};
export const HUMORES = Object.keys(ROSTOS);

/** O humor do Ringo pelo dia: dormindo de madrugada, comemorando com tudo feito, preocupado com atraso. */
export function humorDoDia({ hora, feitas, total, atrasadas }) {
  if (hora < 6) return "dormindo";
  if (total && feitas === total) return "comemorando";
  if (atrasadas) return "preocupado";
  if (feitas) return "feliz";
  return "calmo";
}

export function ringo(humor = "calmo", tamanho = 64) {
  const id = `r${++n}`;
  return `<svg class="ringo ringo-${humor}" width="${tamanho}" height="${tamanho}" viewBox="0 0 64 64" role="img" aria-label="Ringo, o anel do RING Hub">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="metal-claro"/><stop offset=".5" class="metal"/><stop offset="1" class="metal-escuro"/></linearGradient></defs>
    <ellipse class="ringo-sombra" cx="32" cy="60" rx="14" ry="2.4"/>
    <g class="ringo-corpo">
      <circle class="ringo-miolo" cx="32" cy="34" r="15.5"/>
      <circle class="ringo-aro" cx="32" cy="34" r="19" stroke="url(#${id})"/>
      <path class="ringo-reflexo" d="M17.5 27a16 16 0 0 1 9-9.6"/>
      <circle class="ringo-bochecha" cx="21.5" cy="37" r="2.4"/><circle class="ringo-bochecha" cx="42.5" cy="37" r="2.4"/>
      <g class="ringo-rosto">${ROSTOS[humor] ?? ROSTOS.calmo}</g>
      <g class="ringo-pedra"><path class="ringo-garra" d="M28.6 15.6 27.4 12.6M35.4 15.6l1.2-3"/><path class="ringo-pedra-base" d="M27.4 2.6h9.2l3.4 4.4L32 15.6 24 7Z"/><path class="ringo-pedra-face" d="M27.4 2.6h9.2l3.4 4.4H24Z"/><path class="ringo-pedra-faceta" d="M30 2.6 28.7 7 32 15.6 35.3 7 34 2.6"/></g>
      <path class="ringo-faisca" d="M44 6.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"/>
    </g>
    ${humor === "dormindo" ? `<text class="ringo-zz" x="48" y="22">z</text>` : ""}
  </svg>`;
}
