// O app do RING Hub: a mesma página no computador e no celular. Sem framework: o estado vem do servidor, cada
// mudança é uma ação mandada para /api/acao, e o servidor avisa todos os aparelhos para redesenhar.
import { CORES_HABITO, paraData, resumoDoMes, sequencia, ultimosDias } from "./nucleo.mjs";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dinheiro = (centavos) => reais.format(centavos / 100);
const hoje = () => paraData(new Date());
const nomeDia = (dia, opcoes) => new Date(dia + "T12:00").toLocaleDateString("pt-BR", opcoes);

const ABAS = [
  { id: "hoje", nome: "Hoje" },
  { id: "tarefas", nome: "Tarefas" },
  { id: "habitos", nome: "Hábitos" },
  { id: "dinheiro", nome: "Dinheiro" },
];

let estado = null;
let dono = false;
let aba = (location.hash.match(/^#(hoje|tarefas|habitos|dinheiro|celular)$/) || [, "hoje"])[1];
let deck = null;

// ---------- servidor ----------

async function pedir(caminho, corpo) {
  const r = await fetch(caminho, corpo === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(json.erro || "falhou"), { status: r.status });
  return json;
}

async function agir(acao) {
  try {
    estado = (await pedir("/api/acao", acao)).estado;
    desenhar();
  } catch (e) {
    avisar(e.message);
  }
}

async function carregar() {
  try {
    ({ estado, dono } = await pedir("/api/dados"));
  } catch (e) {
    if (e.status === 401) return telaDeParear();
    return avisar("Sem conexão com o hub. Ele está rodando no computador?");
  }
  if (dono) deck = await pedir("/api/deck").catch(() => null);
  desenhar();
}

function ouvir() {
  const fonte = new EventSource("/api/eventos");
  fonte.addEventListener("mudou", () => carregar());
  fonte.onerror = () => {
    fonte.close();
    setTimeout(ouvir, 3000);
  };
}

let avisoTempo;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(avisoTempo);
  avisoTempo = setTimeout(() => (el.hidden = true), 3500);
}

// ---------- parear ----------

function telaDeParear() {
  const codigo = (location.hash.match(/parear=(\d{6})/) || [])[1] || "";
  $("#app").innerHTML = `
    <section class="parear">
      <img src="icone.svg" alt="" width="72" height="72">
      <h1>Conectar ao seu hub</h1>
      <p>No computador, abra o RING Hub e veja o código de 6 dígitos na aba <b>Celular</b>.</p>
      <form id="form-parear">
        <label for="codigo">Código</label>
        <input id="codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required value="${codigo}">
        <label for="nome-aparelho">Nome deste aparelho</label>
        <input id="nome-aparelho" name="nome" maxlength="40" value="${esc(/iphone|ipad/i.test(navigator.userAgent) ? "iPhone" : /android/i.test(navigator.userAgent) ? "Android" : "Celular")}">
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

// ---------- telas ----------

function linhaTarefa(t) {
  const atrasada = !t.feita && t.dia && t.dia < hoje();
  return `
    <li class="tarefa ${t.feita ? "feita" : ""}">
      <button class="marcador" data-acao="tarefa.alternar" data-id="${t.id}" aria-pressed="${t.feita}" aria-label="${t.feita ? "Desmarcar" : "Concluir"} ${esc(t.titulo)}"></button>
      <span class="titulo">${esc(t.titulo)}</span>
      ${t.dia ? `<span class="data ${atrasada ? "atrasada" : ""}">${t.dia === hoje() ? "hoje" : nomeDia(t.dia, { day: "numeric", month: "short" })}</span>` : ""}
      <button class="apagar" data-acao="tarefa.apagar" data-id="${t.id}" aria-label="Apagar ${esc(t.titulo)}">×</button>
    </li>`;
}

function cartaoHabito(h) {
  const dia = hoje();
  const feito = h.feitosEm.includes(dia);
  const seq = sequencia(h, dia);
  const pontos = ultimosDias(dia, 7)
    .map((d) => `<i class="${h.feitosEm.includes(d) ? "sim" : ""}" title="${nomeDia(d, { weekday: "long" })}"></i>`)
    .join("");
  return `
    <li class="habito ${feito ? "feito" : ""}" data-cor="${h.cor}">
      <button class="habito-corpo" data-acao="habito.marcar" data-id="${h.id}" aria-pressed="${feito}">
        <span class="emoji" aria-hidden="true">${esc(h.icone || "✓")}</span>
        <span class="nome">${esc(h.titulo)}</span>
        <span class="seq">${seq > 1 ? `${seq} dias seguidos` : seq ? "1 dia" : "comece hoje"}</span>
        <span class="pontos" aria-label="últimos 7 dias">${pontos}</span>
      </button>
      <button class="apagar" data-acao="habito.apagar" data-id="${h.id}" aria-label="Apagar ${esc(h.titulo)}">×</button>
    </li>`;
}

const formTarefa = `
  <form class="adicionar" data-form="tarefa">
    <input name="titulo" placeholder="Nova tarefa" maxlength="200" required aria-label="Nova tarefa">
    <input name="dia" type="date" aria-label="Para quando">
    <button class="botao">Adicionar</button>
  </form>`;

function telaHoje() {
  const dia = hoje();
  const pendentes = estado.tarefas.filter((t) => !t.feita && (!t.dia || t.dia <= dia));
  const feitosHoje = estado.habitos.filter((h) => h.feitosEm.includes(dia)).length;
  const mes = resumoDoMes(estado.lancamentos, dia.slice(0, 7));
  return `
    <header class="cabeca">
      <p class="sobre">${nomeDia(dia, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>Seu dia</h1>
    </header>
    <div class="resumo">
      <a href="#tarefas" class="numero"><b>${pendentes.length}</b><span>tarefas para hoje</span></a>
      <a href="#habitos" class="numero"><b>${feitosHoje}/${estado.habitos.length}</b><span>hábitos feitos</span></a>
      <a href="#dinheiro" class="numero ${mes.saldo < 0 ? "negativo" : ""}"><b>${dinheiro(mes.saldo)}</b><span>saldo do mês</span></a>
    </div>
    <h2>Para fazer</h2>
    ${pendentes.length ? `<ul class="lista">${pendentes.map(linhaTarefa).join("")}</ul>` : `<p class="vazio">Nada pendente para hoje.</p>`}
    ${formTarefa}
    <h2>Hábitos</h2>
    ${estado.habitos.length ? `<ul class="habitos">${estado.habitos.map(cartaoHabito).join("")}</ul>` : `<p class="vazio">Crie seu primeiro hábito na aba <a href="#habitos">Hábitos</a>.</p>`}`;
}

function telaTarefas() {
  const abertas = estado.tarefas.filter((t) => !t.feita).sort((a, b) => (a.dia || "9").localeCompare(b.dia || "9"));
  const feitas = estado.tarefas.filter((t) => t.feita);
  return `
    <header class="cabeca"><h1>Tarefas</h1></header>
    ${formTarefa}
    ${abertas.length ? `<ul class="lista">${abertas.map(linhaTarefa).join("")}</ul>` : `<p class="vazio">Nenhuma tarefa aberta.</p>`}
    ${feitas.length ? `<h2>Concluídas</h2><ul class="lista">${feitas.map(linhaTarefa).join("")}</ul>` : ""}`;
}

function telaHabitos() {
  return `
    <header class="cabeca"><h1>Hábitos</h1><p class="sobre">Toque no cartão para marcar o dia.</p></header>
    ${estado.habitos.length ? `<ul class="habitos">${estado.habitos.map(cartaoHabito).join("")}</ul>` : ""}
    <form class="adicionar habito-novo" data-form="habito">
      <input name="icone" placeholder="📚" maxlength="4" aria-label="Emoji" class="campo-emoji">
      <input name="titulo" placeholder="Novo hábito" maxlength="60" required aria-label="Novo hábito">
      <div class="cores" role="radiogroup" aria-label="Cor">
        ${CORES_HABITO.map((c, i) => `<label data-cor="${c}"><input type="radio" name="cor" value="${c}" ${i === 0 ? "checked" : ""}><span class="visualmente-oculto">${c}</span></label>`).join("")}
      </div>
      <button class="botao">Criar</button>
    </form>`;
}

function telaDinheiro() {
  const mes = hoje().slice(0, 7);
  const r = resumoDoMes(estado.lancamentos, mes);
  const doMes = estado.lancamentos.filter((l) => l.dia.startsWith(mes)).sort((a, b) => b.dia.localeCompare(a.dia));
  return `
    <header class="cabeca">
      <p class="sobre">${nomeDia(hoje(), { month: "long", year: "numeric" })}</p>
      <h1>Dinheiro</h1>
    </header>
    <div class="resumo">
      <div class="numero"><b>${dinheiro(r.entradas)}</b><span>entrou</span></div>
      <div class="numero"><b>${dinheiro(r.saidas)}</b><span>saiu</span></div>
      <div class="numero ${r.saldo < 0 ? "negativo" : "positivo"}"><b>${dinheiro(r.saldo)}</b><span>saldo</span></div>
    </div>
    <form class="adicionar dinheiro-novo" data-form="lancamento">
      <input name="descricao" placeholder="Descrição" maxlength="80" required aria-label="Descrição">
      <input name="valor" placeholder="0,00" inputmode="decimal" required aria-label="Valor">
      <select name="sentido" aria-label="Entrada ou saída"><option value="saida">Saiu</option><option value="entrada">Entrou</option></select>
      <button class="botao">Lançar</button>
    </form>
    ${
      doMes.length
        ? `<ul class="lista">${doMes
            .map(
              (l) => `
      <li class="lancamento">
        <span class="titulo">${esc(l.descricao)}</span>
        <span class="data">${nomeDia(l.dia, { day: "numeric", month: "short" })}</span>
        <span class="valor ${l.tipo}">${l.tipo === "saida" ? "−" : "+"}${dinheiro(l.valor)}</span>
        <button class="apagar" data-acao="lancamento.apagar" data-id="${l.id}" aria-label="Apagar ${esc(l.descricao)}">×</button>
      </li>`,
            )
            .join("")}</ul>`
        : `<p class="vazio">Nada lançado neste mês.</p>`
    }`;
}

function telaCelular() {
  if (!deck) return `<p class="vazio">Carregando…</p>`;
  const minutos = Math.max(1, Math.round((deck.ate - Date.now()) / 60000));
  return `
    <header class="cabeca"><h1>Seu celular</h1><p class="sobre">O computador serve, o celular usa. Tudo o que você muda num aparece no outro na hora.</p></header>
    <ol class="passos">
      <li><b>Mesmo Wi-Fi.</b> Deixe o celular na mesma rede deste computador.</li>
      <li><b>Aponte a câmera.</b> O QR abre o hub já com o código.</li>
      <li><b>Instale.</b> No iPhone: Compartilhar → Adicionar à Tela de Início. No Android: menu ⋮ → Instalar app.</li>
    </ol>
    <div class="qr">${deck.qr}</div>
    <p class="codigo" aria-label="Código de pareamento">${deck.codigo.replace(/(\d{3})(\d{3})/, "$1 $2")}</p>
    <p class="sobre">Vale por ${minutos} min ou até ser usado. Sem câmera? Digite no navegador do celular:</p>
    <ul class="enderecos">${deck.enderecos.map((e) => `<li><code>${e}</code></li>`).join("") || "<li>Nenhuma rede encontrada. O computador está conectado?</li>"}</ul>
    <h2>Aparelhos conectados</h2>
    ${
      deck.aparelhos.length
        ? `<ul class="lista">${deck.aparelhos
            .map(
              (a) => `
      <li class="aparelho"><span class="titulo">${esc(a.nome)}</span><span class="data">desde ${new Date(a.desde).toLocaleDateString("pt-BR")}</span>
      <button class="apagar" data-tirar="${a.id}" aria-label="Desconectar ${esc(a.nome)}">×</button></li>`,
            )
            .join("")}</ul>`
        : `<p class="vazio">Nenhum ainda.</p>`
    }`;
}

const TELAS = { hoje: telaHoje, tarefas: telaTarefas, habitos: telaHabitos, dinheiro: telaDinheiro, celular: telaCelular };

function desenhar() {
  const abas = dono ? [...ABAS, { id: "celular", nome: "Celular" }] : ABAS;
  if (!TELAS[aba] || (aba === "celular" && !dono)) aba = "hoje";
  // No computador, com tela larga, o painel do celular fica sempre à direita: é o "deck".
  const lateral = dono && aba !== "celular" && matchMedia("(min-width: 1100px)").matches;
  // Outro aparelho mudou algo enquanto você digitava: o que estava escrito volta depois de redesenhar.
  const foco = document.activeElement?.closest("form")?.dataset.form;
  const rascunhos = [...document.querySelectorAll("[data-form]")].map((f) => [f.dataset.form, [...new FormData(f)]]);
  $("#app").innerHTML = `
    <nav class="abas" aria-label="Seções">
      <span class="marca"><img src="icone.svg" alt="" width="28" height="28">RING Hub</span>
      ${abas.map((a) => `<a href="#${a.id}" class="aba" ${a.id === aba ? 'aria-current="page"' : ""}><span class="ico ico-${a.id}" aria-hidden="true"></span>${a.nome}</a>`).join("")}
    </nav>
    <main id="tela" class="tela-${aba}" tabindex="-1">${TELAS[aba]()}</main>
    ${lateral ? `<aside class="deck" aria-label="Conectar celular">${telaCelular()}</aside>` : ""}`;
  document.body.classList.toggle("com-deck", lateral);
  for (const [nome, campos] of rascunhos)
    for (const [k, v] of campos) {
      const campo = document.querySelector(`[data-form="${nome}"] [name="${k}"]:not([type=radio])`);
      if (campo && v) campo.value = v;
    }
  if (foco) document.querySelector(`[data-form="${foco}"] input`)?.focus();
}

// ---------- eventos ----------

document.addEventListener("click", async (ev) => {
  const alvo = ev.target.closest("[data-acao], [data-tirar]");
  if (!alvo) return;
  if (alvo.dataset.tirar) {
    await pedir("/api/aparelhos/tirar", { id: alvo.dataset.tirar }).catch((e) => avisar(e.message));
    return carregar();
  }
  const acao = { tipo: alvo.dataset.acao, id: alvo.dataset.id };
  if (acao.tipo === "habito.marcar") acao.dia = hoje();
  if (acao.tipo.endsWith(".apagar") && !confirmarApagar(alvo)) return;
  agir(acao);
});

// Apagar pede um segundo toque no mesmo botão (em vez de um confirm() que trava a tela).
function confirmarApagar(botao) {
  if (botao.dataset.armado) return true;
  botao.dataset.armado = "1";
  botao.textContent = "apagar?";
  setTimeout(() => {
    delete botao.dataset.armado;
    botao.textContent = "×";
  }, 2500);
  return false;
}

document.addEventListener("submit", (ev) => {
  const form = ev.target.closest("[data-form]");
  if (!form) return;
  ev.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  const tipo = form.dataset.form;
  if (tipo === "tarefa") agir({ tipo: "tarefa.criar", titulo: f.titulo, dia: f.dia || (aba === "hoje" ? hoje() : null) });
  if (tipo === "habito") agir({ tipo: "habito.criar", titulo: f.titulo, icone: f.icone, cor: f.cor });
  if (tipo === "lancamento") agir({ tipo: "lancamento.criar", descricao: f.descricao, valor: f.valor, sentido: f.sentido, dia: hoje() });
  form.reset();
});

addEventListener("hashchange", () => {
  const nova = location.hash.slice(1);
  if (TELAS[nova] && estado) {
    aba = nova;
    desenhar();
    $("#tela").focus({ preventScroll: true });
  }
});
matchMedia("(min-width: 1100px)").addEventListener("change", () => estado && desenhar());
// O código do QR troca a cada 5 minutos.
setInterval(async () => {
  if (!dono) return;
  deck = await pedir("/api/deck").catch(() => deck);
  const painel = aba === "celular" ? $("#tela") : $(".deck");
  if (painel) painel.innerHTML = telaCelular();
}, 60_000);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
carregar().then(() => estado && ouvir());
