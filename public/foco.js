// Pomodoro. Fica no aparelho em que foi ligado (localStorage), sobrevive a recarregar a página e, quando acaba,
// registra o foco (e a sessão de estudo, se tiver matéria).
import { hoje } from "/nucleo/datas.mjs";
import { esc } from "./ui.js";

const CHAVE = "hub:foco";
const ler = () => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || "null");
  } catch {
    return null;
  }
};
const gravar = (f) => {
  try {
    f ? localStorage.setItem(CHAVE, JSON.stringify(f)) : localStorage.removeItem(CHAVE);
  } catch {}
};

export const atual = ler;
const decorrido = (f) => f.acumulado + (f.pausadoEm ? 0 : Date.now() - f.inicio);
export const restante = (f) => Math.max(0, f.minutos * 60_000 - decorrido(f));
export const formatar = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function iniciar(minutos, materia, assunto) {
  gravar({ inicio: Date.now(), acumulado: 0, minutos, materia: materia || null, assunto: assunto || null, pausadoEm: null });
}

async function registrar(ctx, f, minutos) {
  if (minutos < 1) return;
  const dia = hoje();
  const acoes = [{ tipo: "criar", colecao: "focos", dados: { data: dia, minutos, materia: f.materia ?? undefined, assunto: f.assunto ?? undefined } }];
  if (f.materia && ctx.estado.materias.some((m) => m.id === f.materia)) acoes.push({ tipo: "criar", colecao: "sessoes", dados: { materia: f.materia, data: dia, minutos } });
  await ctx.lote(acoes);
}

export const acoes = {
  "foco-iniciar": (ctx, d) => {
    iniciar(Number(d.min) || ctx.estado.config.pomodoro || 25, d.materia, d.assunto);
    ctx.redesenhar();
  },
  "foco-pausar": (ctx) => {
    const f = ler();
    if (f && !f.pausadoEm) gravar({ ...f, acumulado: decorrido(f), pausadoEm: Date.now() });
    ctx.redesenhar();
  },
  "foco-continuar": (ctx) => {
    const f = ler();
    if (f?.pausadoEm) gravar({ ...f, inicio: Date.now(), pausadoEm: null });
    ctx.redesenhar();
  },
  // Parar antes da hora ainda guarda os minutos feitos.
  "foco-parar": async (ctx) => {
    const f = ler();
    gravar(null);
    if (f) await registrar(ctx, f, Math.floor(decorrido(f) / 60_000));
    ctx.redesenhar();
  },
};

export function vigiar(ctx, tocar) {
  const f = ler();
  if (!f || f.pausadoEm || restante(f) > 0) return;
  gravar(null);
  registrar(ctx, f, f.minutos);
  tocar(`foco:${f.inicio}`, "Foco concluído", `${f.minutos} min${f.assunto ? ` de ${f.assunto}` : ""}. Hora de uma pausa de ${ctx.estado.config.pausa ?? 5} min.`);
}

export function pilula(ctx) {
  const f = ler();
  if (!f) return "";
  const materia = ctx.estado.materias.find((m) => m.id === f.materia);
  return `<div class="foco-pilula" role="timer" aria-live="off">
    <span class="foco-ponto ${f.pausadoEm ? "pausado" : ""}" aria-hidden="true"></span>
    <b id="foco-tempo">${formatar(restante(f))}</b>
    <span class="foco-nome">${esc(f.assunto || materia?.titulo || "Foco")}</span>
    ${f.pausadoEm ? `<button type="button" data-acao="foco-continuar">Continuar</button>` : `<button type="button" data-acao="foco-pausar">Pausar</button>`}
    <button type="button" data-acao="foco-parar" data-confirmar="Parar?">Parar</button>
  </div>`;
}

// Atualiza só o relógio, sem redesenhar a tela.
setInterval(() => {
  const el = document.getElementById("foco-tempo");
  const f = ler();
  if (el && f) el.textContent = formatar(restante(f));
}, 1000);
