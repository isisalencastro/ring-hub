// Pedacinhos de interface usados por todas as telas. Tudo vira texto HTML; `esc` em todo dado que vem do usuário.
import { CORES } from "/nucleo/esquemas.mjs";
import { deData } from "/nucleo/datas.mjs";
import { ico } from "./icones.js";

export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const attr = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`))
    .join(" ");

export const nomeDia = (dia, opcoes) => deData(dia).toLocaleDateString("pt-BR", opcoes);
export const diaCurto = (dia) => nomeDia(dia, { day: "numeric", month: "short" });
export const diaLongo = (dia) => nomeDia(dia, { weekday: "long", day: "numeric", month: "long" });
export const nomeMes = (mes) => deData(`${mes}-01`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

export const cabeca = (titulo, sobre = "", acoes = "") => `
  <header class="cabeca">
    <div class="titulos">${sobre ? `<p class="sobre">${sobre}</p>` : ""}<h1>${titulo}</h1></div>
    ${acoes ? `<div class="cabeca-acoes">${acoes}</div>` : ""}
  </header>`;

export const botao = (rotulo, acao, extra = {}) => `<button type="button" ${attr({ class: "botao", "data-acao": acao, ...extra })}>${rotulo}</button>`;
export const botaoSec = (rotulo, acao, extra = {}) => botao(rotulo, acao, { class: "botao secundario", ...extra });
export const apagar = (acao, id, rotulo) => `<button type="button" class="apagar" data-acao="${acao}" data-id="${esc(id)}" aria-label="Apagar ${esc(rotulo)}">${ico("trash-2", 15)}</button>`;

export const vazio = (texto) => `<p class="vazio">${texto}</p>`;
/** Cartão branco com título, o bloco básico das telas da RING. */
export const secao = (titulo, conteudo, acoes = "") => `<section class="cartao"><div class="cartao-titulo"><span>${titulo}</span>${acoes ? `<div class="direita">${acoes}</div>` : ""}</div>${conteudo}</section>`;
/** Segmentos (a cápsula com o item escolhido em preto). itens: [valor, rótulo, href?] */
export const segmentos = (itens, atual, acao) =>
  `<div class="segmentos" role="group">${itens
    .map(([v, r, href]) => (href ? `<a href="${href}" ${v === atual ? 'aria-current="page"' : ""}>${r}</a>` : `<button type="button" data-acao="${acao}" data-valor="${esc(v)}" aria-pressed="${v === atual}">${r}</button>`))
    .join("")}</div>`;
export { ico };

export const opcoes = (lista, atual, vazioRotulo) =>
  (vazioRotulo !== undefined ? `<option value="">${esc(vazioRotulo)}</option>` : "") +
  lista.map(([v, r]) => `<option value="${esc(v)}" ${String(v) === String(atual ?? "") ? "selected" : ""}>${esc(r)}</option>`).join("");

export const campo = (rotulo, html, dica = "") => `<label class="campo"><span>${rotulo}</span>${html}${dica ? `<small>${dica}</small>` : ""}</label>`;

export const seletorCor = (atual = CORES[0], nome = "cor") => `
  <div class="cores" role="radiogroup" aria-label="Cor">
    ${CORES.map((c) => `<label data-cor="${c}"><input type="radio" name="${nome}" value="${c}" ${c === atual ? "checked" : ""}><span class="visualmente-oculto">${c}</span></label>`).join("")}
  </div>`;

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const seletorDias = (marcados = [], nome = "dias") => `
  <div class="dias-semana" role="group" aria-label="Dias da semana">
    ${DIAS.map((d, i) => `<label><input type="checkbox" name="${nome}" value="${i}" ${marcados.includes(i) ? "checked" : ""}><span aria-hidden="true">${d}</span><span class="visualmente-oculto">${NOMES_DIAS[i]}</span></label>`).join("")}
  </div>`;

/** Anel de progresso (0 a 1) em SVG. */
export function anel(fracao, rotulo = "", tamanho = 56) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return `<svg class="anel" width="${tamanho}" height="${tamanho}" viewBox="0 0 56 56" role="img" aria-label="${esc(rotulo || `${Math.round(fracao * 100)}%`)}">
    <circle cx="28" cy="28" r="${r}" class="anel-fundo"/>
    <circle cx="28" cy="28" r="${r}" class="anel-valor" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, Math.max(0, fracao)))}" transform="rotate(-90 28 28)"/>
    <text x="28" y="32" text-anchor="middle">${Math.round(fracao * 100)}%</text>
  </svg>`;
}

export const barra = (fracao, rotulo = "") => `<div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(fracao * 100)}" ${rotulo ? `aria-label="${esc(rotulo)}"` : ""}><i style="--f:${Math.min(1, Math.max(0, fracao))}"></i></div>`;

/** Lê um formulário em objeto; campos repetidos (checkbox) viram lista. */
export function lerForm(form) {
  const o = {};
  for (const [k, v] of new FormData(form)) {
    if (k in o) o[k] = [].concat(o[k], v);
    else o[k] = form.querySelectorAll(`[name="${k}"][type=checkbox]`).length > 1 ? [v] : v;
  }
  return o;
}

export const numeros = (v) => [].concat(v ?? []).map(Number);
export const ouNada = (v) => (v === undefined || v === "" ? null : v);
