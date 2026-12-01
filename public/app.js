// A casca do RING Hub: a mesma página no computador e no celular. Sem framework: o estado vem do servidor, cada
// mudança é uma ação mandada para /api/acao, e o servidor avisa todos os aparelhos para redesenhar.
// Cada área mora em telas/<área>.js e exporta { id, nome, grupo, render(ctx), acoes, forms }.
import { hoje, agoraHora } from "/nucleo/datas.mjs";
import { lembretesDaHora, tarefasDoDia, eventosDoDia } from "/nucleo/vida.mjs";
import { esc, lerForm } from "./ui.js";
import { ico, ICONES } from "./icones.js";
import { marca } from "./marca.js";
import * as foco from "./foco.js";
import * as busca from "./busca-rapida.js";
import { ditar } from "./ditado.js";

const MODULOS = ["hoje", "tarefas", "agenda", "estudos", "kb", "diario", "metas", "financas", "bemestar", "treinos", "calorias", "marcos", "agentes", "ringo", "busca", "ajustes", "celular", "mais"];
const TELAS = Object.fromEntries((await Promise.all(MODULOS.map((m) => import(`./telas/${m}.js`)))).map((m) => [m.tela.id, m.tela]));
const NO_TRILHO = ["tarefas", "agenda", "bemestar", "estudos", "financas", "kb", "diario", "metas", "treinos", "calorias", "marcos", "agentes", "ringo"];
const EMBAIXO = ["celular", "ajustes"];
// No celular, as cinco do app do iPhone da RING: Hoje, Tarefas, Hábitos, Finanças e Mais.
const NO_CELULAR = [["hoje", "Hoje"], ["tarefas", "Tarefas"], ["bemestar", "Hábitos"], ["financas", "Finanças"], ["mais", "Mais"]];

const $ = (s) => document.querySelector(s);

// ---------- estado ----------

const ctx = {
  estado: null,
  dono: false,
  deck: null,
  kb: null, // { pastas, notas } da KnowledgeBase, carregado quando alguma tela pede
  rota: [], // "#estudos/materia/abc" vira ["estudos", "materia", "abc"]
  esc,
  hoje,
  pedir,
  avisar,
  agir,
  criar: (colecao, dados) => agir({ tipo: "criar", colecao, dados }),
  mudar: (colecao, id, dados) => agir({ tipo: "mudar", colecao, id, dados }),
  apagar: (colecao, id) => agir({ tipo: "apagar", colecao, id }),
  config: (dados) => agir({ tipo: "config", dados }),
  lote: (acoes) => agir({ tipo: "lote", acoes }),
  navegar: (hash) => (location.hash = hash),
  redesenhar: () => desenhar(),
  folha,
  fecharFolha,
  telas: () => TELAS,
  carregarKb,
  agentes: null, // { agentes, atividade, dono } da área Agentes
  carregarAgentes: async () => {
    ctx.agentes = await pedir("/api/agentes").catch(() => ctx.agentes);
    desenhar();
  },
  foco,
  cache: {}, // memória por tela (filtros, rascunhos) enquanto a página está aberta
};
window.__hub = ctx; // ajuda a depurar pelo console

async function pedir(caminho, corpo) {
  const r = await fetch(caminho, corpo === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(json.erro || "falhou"), { status: r.status });
  return json;
}

async function agir(acao) {
  try {
    ctx.estado = (await pedir("/api/acao", acao)).estado;
    desenhar();
    return true;
  } catch (e) {
    avisar(e.message);
    return false;
  }
}

async function carregarKb(forcar = false) {
  if (ctx.kb && !forcar) return ctx.kb;
  ctx.kb = await pedir("/api/kb");
  return ctx.kb;
}

async function carregar() {
  try {
    ({ estado: ctx.estado, dono: ctx.dono } = await pedir("/api/dados"));
  } catch (e) {
    if (e.status === 401) return telaDeParear();
    return avisar("Sem conexão com o hub. Ele está rodando no computador?");
  }
  if (ctx.dono) ctx.deck = await pedir("/api/deck").catch(() => null);
  ctx.agentes = await pedir("/api/agentes").catch(() => null);
  desenhar();
}

// Outro aparelho mudou algo: recarrega. Se você está digitando, espera sair do campo para não perder o texto.
let pendente = null;
function ouvir() {
  const fonte = new EventSource("/api/eventos");
  fonte.addEventListener("mudou", async (ev) => {
    const { o } = JSON.parse(ev.data || "{}");
    pendente = async () => {
      if (o === "kb") {
        dispatchEvent(new Event("hub:kb"));
        if (ctx.kb) await carregarKb(true);
        desenhar();
      } else if (o === "agentes") {
        ctx.agentes = await pedir("/api/agentes").catch(() => ctx.agentes);
        desenhar();
      } else await carregar();
    };
    if (!digitando()) aplicarPendente();
  });
  fonte.onerror = () => {
    fonte.close();
    setTimeout(ouvir, 3000);
  };
}
const digitando = () => document.activeElement?.matches("input:not([type=checkbox]):not([type=radio]), textarea, select") || $("dialog[open]");
function aplicarPendente() {
  const p = pendente;
  pendente = null;
  p?.();
}
document.addEventListener("focusout", () => setTimeout(() => pendente && !digitando() && aplicarPendente(), 50));

let avisoTempo;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(avisoTempo);
  avisoTempo = setTimeout(() => (el.hidden = true), 4000);
}

// ---------- folha (diálogo) ----------

/** Abre um diálogo com `html` (que costuma ter um <form data-form=...>). A tela atual cuida do submit. */
function folha(titulo, html) {
  const d = $("#folha");
  d.innerHTML = `<div class="folha-cabeca"><h2>${titulo}</h2><button type="button" class="apagar" data-acao="fechar-folha" aria-label="Fechar">×</button></div><div class="folha-corpo">${html}</div>`;
  if (!d.open) d.showModal();
  d.querySelector("input:not([type=hidden]), textarea, select")?.focus();
}
function fecharFolha() {
  const d = $("#folha");
  if (d.open) d.close();
}

// ---------- parear ----------

function telaDeParear() {
  const codigo = (location.hash.match(/parear=(\d{6})/) || [])[1] || "";
  const nome = /iphone|ipad/i.test(navigator.userAgent) ? "iPhone" : /android/i.test(navigator.userAgent) ? "Android" : "Celular";
  $("#app").innerHTML = `
    <section class="parear">
      <img src="icone.svg" alt="" width="72" height="72">
      <h1>Conectar ao seu hub</h1>
      <p>No computador, abra o RING Hub e veja o código de 6 dígitos na área <b>Celular</b>.</p>
      <form id="form-parear">
        <label for="codigo">Código</label>
        <input id="codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required value="${codigo}">
        <label for="nome-aparelho">Nome deste aparelho</label>
        <input id="nome-aparelho" name="nome" maxlength="40" value="${nome}">
        <button class="botao">Conectar</button>
      </form>
    </section>`;
  $("#form-parear").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try {
      await pedir("/api/parear", { codigo: f.get("codigo"), nome: f.get("nome") });
      history.replaceState(null, "", "#hoje");
      await carregar();
      ouvir();
    } catch (e) {
      avisar(e.message);
    }
  };
  if (codigo) $("#form-parear").requestSubmit();
}

// ---------- desenho ----------

const lerRota = () => {
  // Separa antes de decodificar: o caminho de uma nota vem com as barras codificadas (%2F) numa parte só.
  const partes = (location.hash.slice(1) || "hoje").split("/").map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  return TELAS[partes[0]] ? partes : ["hoje"];
};

function nav() {
  const item = (id) => {
    const t = TELAS[id];
    if (!t || (id === "celular" && !ctx.dono)) return "";
    return `<a href="#${id}" class="item" ${ctx.rota[0] === id ? 'aria-current="page"' : ""} aria-label="${t.nome}">${ico(ICONES[id], 19)}<span class="dica-item">${t.nome}</span></a>`;
  };
  const aba = ([id, nome]) => {
    const atual = ctx.rota[0] === id || (id === "mais" && !NO_CELULAR.some(([x]) => x === ctx.rota[0]));
    return `<a href="#${id}" class="aba" ${atual ? 'aria-current="page"' : ""}>${ico(ICONES[id], 22)}<span>${nome}</span></a>`;
  };
  return `
    <nav class="trilho" aria-label="Áreas">
      <a href="#hoje" class="logo" aria-label="Hoje" ${ctx.rota[0] === "hoje" ? 'aria-current="page"' : ""}>${marca(34)}</a>
      ${NO_TRILHO.map(item).join("")}
      <span class="separa"></span>
      ${EMBAIXO.map(item).join("")}
    </nav>
    <nav class="abas" aria-label="Áreas principais">${NO_CELULAR.map(aba).join("")}</nav>`;
}

// Busca e foco no canto de cima, como na barra do sistema da RING.
function barraGlobal() {
  const f = foco.atual();
  return `<div class="barra-global">
    <button type="button" class="pilula" data-acao="abrir-busca">${ico("search", 15)}Buscar <kbd>Ctrl K</kbd></button>
    ${f ? "" : `<button type="button" class="pilula foco" data-acao="foco-iniciar">${ico("play", 15)}Foco ${ctx.estado.config.pomodoro ?? 25} min</button>`}
  </div>`;
}

function desenhar() {
  if (!ctx.estado) return;
  ctx.rota = lerRota();
  const tela = TELAS[ctx.rota[0]];
  // Rascunhos: o que estava escrito nos formulários volta depois de redesenhar.
  // O formulário que acabou de ser enviado não volta: ele já virou item.
  const rascunhos = [...document.querySelectorAll("#tela [data-form]")].filter((f) => f !== enviando).map((f) => [f.dataset.form, [...new FormData(f)]]);
  const rolagem = scrollY;
  const mesmaTela = document.body.dataset.tela === ctx.rota.join("/");
  let corpo;
  try {
    corpo = tela.render(ctx);
  } catch (e) {
    console.error(e);
    corpo = `<p class="vazio">Esta tela falhou: ${esc(e.message)}</p>`;
  }
  $("#app").innerHTML = `${nav()}<main id="tela" class="tela-${tela.id}" tabindex="-1">${barraGlobal()}${corpo}</main>${foco.pilula(ctx)}`;
  document.body.dataset.tela = ctx.rota.join("/");
  for (const [nome, campos] of rascunhos)
    for (const [k, v] of campos) {
      const c = document.querySelector(`#tela [data-form="${nome}"] [name="${k}"]:not([type=radio]):not([type=checkbox]):not([type=hidden])`);
      if (c && v && !c.value) c.value = v;
    }
  if (mesmaTela) scrollTo(0, rolagem);
  tela.montar?.(ctx, $("#tela"));
}

// ---------- eventos ----------

let enviando = null;

const ACOES_GERAIS = {
  "fechar-folha": () => fecharFolha(),
  "abrir-busca": () => busca.abrir(ctx),
  ...foco.acoes,
  ditar,
};

async function despachar(nome, el, ev) {
  const tela = TELAS[ctx.rota[0]];
  const fn = tela.acoes?.[nome] ?? ACOES_GERAIS[nome];
  if (!fn) return console.warn("ação sem dono", nome);
  if (el.dataset.confirmar && !confirmarDuplo(el)) return;
  try {
    await fn(ctx, el.dataset, el, ev);
  } catch (e) {
    console.error(e);
    avisar(e.message);
  }
}

// Ações perigosas pedem um segundo toque no mesmo botão (em vez de um confirm() que trava a tela).
function confirmarDuplo(el) {
  if (el.dataset.armado) return true;
  el.dataset.armado = "1";
  const antes = el.innerHTML;
  el.textContent = el.dataset.confirmar;
  setTimeout(() => {
    delete el.dataset.armado;
    el.innerHTML = antes;
  }, 2500);
  return false;
}

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-acao]");
  if (!el || el.matches("input, select, textarea")) return; // campos respondem no "change"
  if (el.tagName === "A") ev.preventDefault();
  despachar(el.dataset.acao, el, ev);
});
document.addEventListener("change", (ev) => {
  const el = ev.target.closest("select[data-acao], input[data-acao]");
  if (el) despachar(el.dataset.acao, el, ev);
});
document.addEventListener("submit", async (ev) => {
  const form = ev.target.closest("[data-form]");
  if (!form) return;
  ev.preventDefault();
  const tela = TELAS[ctx.rota[0]];
  const fn = tela.forms?.[form.dataset.form];
  if (!fn) return console.warn("formulário sem dono", form.dataset.form);
  const botao = form.querySelector("button[type=submit], button:not([type])");
  if (botao) botao.disabled = true;
  enviando = form;
  try {
    const ok = await fn(ctx, lerForm(form), form, ev.submitter);
    if (ok !== false) {
      if (form.closest("dialog")) fecharFolha();
      else form.reset();
    }
  } catch (e) {
    console.error(e);
    avisar(e.message);
  } finally {
    enviando = null;
    if (botao) botao.disabled = false;
  }
});

// Ctrl K (ou Cmd K) abre a busca de qualquer tela.
addEventListener("keydown", (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k" && ctx.estado) {
    ev.preventDefault();
    busca.abrir(ctx);
  }
});

addEventListener("hashchange", () => {
  if (!ctx.estado) return;
  fecharFolha();
  desenhar();
  $("#tela")?.focus({ preventScroll: true });
  scrollTo(0, 0);
});

// ---------- lembretes ----------
// Com o hub aberto (no computador ou no celular), avisa na hora de lembretes, tarefas e compromissos com hora.
// Notificação com o app fechado precisaria de servidor de push na internet, o que o hub não usa de propósito.

const jaTocou = new Set(JSON.parse(localStorage.getItem("hub:tocou") || "[]"));
function tocar(chave, titulo, corpo) {
  if (jaTocou.has(chave)) return;
  jaTocou.add(chave);
  try {
    localStorage.setItem("hub:tocou", JSON.stringify([...jaTocou].slice(-200)));
  } catch {}
  if ("Notification" in window && Notification.permission === "granted") new Notification(titulo, { body: corpo, icon: "icone-192.png", tag: chave });
  else avisar(`${titulo}: ${corpo}`);
}
function vigiar() {
  const e = ctx.estado;
  if (!e) return;
  const dia = hoje();
  const hora = agoraHora();
  for (const l of lembretesDaHora(e.lembretes, new Date().getDay(), hora)) tocar(`l:${l.id}:${dia}`, "Lembrete", l.texto);
  for (const t of tarefasDoDia(e.tarefas, dia, dia)) if (t.hora === hora && !t.feita) tocar(`t:${t.id}:${dia}`, "Tarefa", t.titulo);
  for (const ev of eventosDoDia(e.eventos, dia)) if (ev.hora === hora) tocar(`e:${ev.id}:${dia}`, "Agora", `${ev.titulo}${ev.local ? ` · ${ev.local}` : ""}`);
  foco.vigiar(ctx, tocar);
}
setInterval(vigiar, 20_000);
// O código de pareamento troca a cada 5 minutos: na área Celular, renova sozinho.
setInterval(async () => {
  if (!ctx.dono || ctx.rota[0] !== "celular" || digitando()) return;
  ctx.deck = await pedir("/api/deck").catch(() => ctx.deck);
  desenhar();
}, 60_000);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
await carregar();
if (ctx.estado) ouvir();
