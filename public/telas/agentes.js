// Agentes: o hub como harness da IA pessoal. Conecta agentes por MCP (Claude Code, Claude Desktop, Cursor, Hermes…),
// mostra a memória que a IA guarda sobre a pessoa (editável, ela manda) e a atividade de cada agente.
import { paraHtml } from "/nucleo/markdown.mjs";
import { fatosDe, PASTA_MEMORIA, PERFIL } from "/nucleo/memoria.mjs";
import { esc, cabeca, secao, vazio, campo, opcoes, ico, diaCurto } from "../ui.js";
import { ringo } from "../marca.js";

const ABAS = [
  ["conectar", "Conectar"],
  ["memoria", "Aprendizados"],
  ["atividade", "Atividade"],
];
const memoria = { notas: null, carregando: false };

async function carregarMemoria(ctx) {
  if (memoria.carregando) return;
  memoria.carregando = true;
  try {
    const { notas } = await ctx.carregarKb(true);
    const da = notas.filter((n) => n.caminho.startsWith(PASTA_MEMORIA + "/"));
    memoria.notas = await Promise.all(da.map(async (n) => ({ caminho: n.caminho, titulo: n.titulo, texto: (await ctx.pedir(`/api/kb/nota?caminho=${encodeURIComponent(n.caminho)}`)).texto })));
  } catch (e) {
    ctx.avisar(e.message);
  }
  memoria.carregando = false;
  ctx.redesenhar();
}

const quando = (iso) => {
  if (!iso) return "nunca";
  const d = new Date(iso);
  const min = Math.round((Date.now() - d) / 60000);
  return min < 1 ? "agora" : min < 60 ? `há ${min} min` : min < 60 * 24 ? `há ${Math.round(min / 60)} h` : d.toLocaleDateString("pt-BR");
};

function trechos(chave, raiz) {
  const url = `${location.origin.includes("localhost") ? location.origin : "http://localhost:4747"}/mcp`;
  const stdio = JSON.stringify({ mcpServers: { "ring-hub": { command: "node", args: [`${raiz}/mcp-stdio.mjs`], env: { HUB_CHAVE: chave, HUB_URL: url.replace(/\/mcp$/, "") } } } }, null, 2);
  const http = JSON.stringify({ mcpServers: { "ring-hub": { url, headers: { Authorization: `Bearer ${chave}` } } } }, null, 2);
  return [
    ["Claude Code", `claude mcp add --transport http ring-hub ${url} --header "Authorization: Bearer ${chave}"`],
    ["Cursor, Windsurf e clientes com HTTP", http],
    ["Claude Desktop e clientes só stdio", stdio],
  ];
}

function conectar(ctx) {
  const a = ctx.agentes;
  if (!a) return vazio("Carregando…");
  const lista = a.agentes;
  return `
    <div class="grade lateral-dir">
      <div class="coluna-pilha">
        <section class="cartao convite-ia">
          <div>${ringo(lista.length ? "feliz" : "calmo", 96)}</div>
          <div>
            <h2>Sua IA, com memória e com a sua vida à mão.</h2>
            <p class="sobre">Conecte qualquer agente que fale MCP. Ele lê seu dia, suas notas e o que já aprendeu sobre você, cria tarefas e compromissos a partir do que você disser e guarda o que aprender sobre você na aba <b>Aprendizados da IA</b> da sua KnowledgeBase, além de documentar as sessões de trabalho. Tudo no seu computador.</p>
          </div>
        </section>
        ${secao(
          `Agentes conectados <span class="conta">${lista.length}</span>`,
          lista.length
            ? `<ul class="lista">${lista.map((g) => `<li>
                <span class="bloco-icone" style="background:var(--acao);color:var(--acao-texto);width:34px;height:34px;border-radius:50%;display:grid;place-items:center">${ico("bot", 16)}</span>
                <span class="texto-linha"><span class="titulo">${esc(g.nome)}</span><span class="meta"><span>${g.escopo === "escrever" ? `${ico("pencil", 12)} lê e escreve` : `${ico("eye", 12)} só lê`}</span><span>usou ${quando(g.ultimoUso)}</span></span></span>
                ${a.dono ? `<select data-acao="escopo" data-id="${g.id}" aria-label="Permissão de ${esc(g.nome)}">${opcoes([["ler", "Só lê"], ["escrever", "Lê e escreve"]], g.escopo)}</select>
                <button type="button" class="redondo mini" data-acao="desconectar" data-id="${g.id}" data-confirmar="?" aria-label="Desconectar ${esc(g.nome)}">${ico("x", 14)}</button>` : ""}
              </li>`).join("")}</ul>`
            : vazio("Nenhum agente ainda. Crie uma chave ao lado."),
        )}
      </div>
      ${a.dono
        ? `<section class="cartao">
            <div class="cartao-titulo"><span>Conectar um agente</span></div>
            <form data-form="novo-agente" class="pilha">
              ${campo("Nome", `<input name="nome" required maxlength="40" placeholder="Claude Code, Cursor, Hermes…">`)}
              ${campo("Permissão", `<select name="escopo">${opcoes([["escrever", "Lê e escreve (recomendado)"], ["ler", "Só lê"]], "escrever")}</select>`, "Escrever = criar tarefas, compromissos, notas, cartões e guardar memórias. Apagar, nunca.")}
              <button class="botao">${ico("key-round", 15)}Criar chave</button>
            </form>
            <p class="sobre" style="margin-top:14px">${ico("shield-check", 14)} Cada agente tem a chave dele. O hub guarda só o hash, registra o que cada um fez e você desconecta quando quiser.</p>
          </section>`
        : secao("Conectar um agente", `<p class="sobre">Criar chaves só no computador do hub.</p>`)}
    </div>`;
}

function memoriaTela(ctx) {
  if (!memoria.notas) {
    carregarMemoria(ctx);
    return vazio("Abrindo a memória…");
  }
  const perfil = memoria.notas.find((n) => n.caminho === PERFIL);
  const assuntos = memoria.notas.filter((n) => n.caminho !== PERFIL);
  const total = assuntos.reduce((s, n) => s + fatosDe(n.texto).length, 0);
  return `
    <div class="grade lateral-dir">
      <div class="coluna-pilha">
        <section class="cartao">
          <div class="cartao-titulo"><span>${ico("brain", 18)} O que a IA sabe sobre você <span class="conta">${total} fatos</span></span></div>
          <p class="sobre" style="margin-top:-6px">Cada assunto é um arquivo Markdown na pasta <code>Aprendizados da IA</code> da KB. Apague o que não for verdade: a IA lê isto antes de falar com você.</p>
        </section>
        ${assuntos.length
          ? assuntos
              .map((n) => {
                const fatos = fatosDe(n.texto);
                return secao(
                  `${esc(n.titulo)} <span class="conta">${fatos.length}</span>`,
                  fatos.length
                    ? `<ul class="lista fatos">${fatos.map((f, i) => `<li><span class="texto-linha"><span class="titulo">${esc(f.fato)}</span><span class="meta">${f.fonte ? `<span>${ico(f.fonte === "Você" ? "pencil" : "bot", 12)} ${esc(f.fonte)}</span>` : ""}${f.dia ? `<span>${diaCurto(f.dia)}</span>` : ""}</span></span><button type="button" class="apagar" data-acao="esquecer" data-caminho="${esc(n.caminho)}" data-i="${i}" data-confirmar="?" aria-label="Esquecer">${ico("x", 14)}</button></li>`).join("")}</ul>`
                    : vazio("Sem fatos."),
                  `<a class="botao secundario mini" href="#kb/${encodeURIComponent(n.caminho)}">${ico("pencil", 13)}Editar</a>`,
                );
              })
              .join("")
          : `<section class="cartao parabens">${ringo("pensando", 90)}<h2>Nada aprendido ainda</h2><p class="sobre">Quando um agente conectado (ou o Ringo) aprender algo sobre você, aparece aqui, por assunto.</p></section>`}
      </div>
      <div class="coluna-pilha">
        <section class="cartao">
          <div class="cartao-titulo"><span>Perfil</span><a class="botao secundario mini" href="#kb/${encodeURIComponent(PERFIL)}/editar">${ico("pencil", 13)}Escrever</a></div>
          <div class="nota-html perfil-curto">${perfil ? paraHtml(perfil.texto) : vazio("Sem perfil.")}</div>
        </section>
        ${secao(
          "Ensinar algo à IA",
          `<form data-form="ensinar" class="pilha">
            ${campo("Assunto", `<input name="assunto" required maxlength="60" list="assuntos-memoria" placeholder="Rotina, Estudos, Carreira…"><datalist id="assuntos-memoria">${["Rotina", "Estudos", "Carreira", "Saúde", "Dinheiro", "Preferências", "Projetos", ...assuntos.map((n) => n.titulo)].map((a) => `<option value="${esc(a)}">`).join("")}</datalist>`)}
            ${campo("Fato", `<input name="fato" required maxlength="600" placeholder="Estudo melhor de manhã, antes do trabalho">`)}
            <button class="botao">${ico("brain", 15)}Guardar na memória</button>
          </form>`,
        )}
      </div>
    </div>`;
}

function atividade(ctx) {
  const a = ctx.agentes;
  if (!a) return vazio("Carregando…");
  return secao(
    `O que os agentes fizeram <span class="conta">${a.atividade.length}</span>`,
    a.atividade.length
      ? `<ul class="lista">${a.atividade.map((x) => `<li class="${x.ok ? "" : "passou"}"><span class="tipo-treino" data-tipo="${x.escreveu ? "luta" : "cardio"}">${x.escreveu ? "escreveu" : "leu"}</span><span class="texto-linha"><span class="titulo"><code>${esc(x.ferramenta)}</code> · ${esc(x.agente)}${x.ok ? "" : " · falhou"}</span>${x.resumo ? `<span class="meta">${esc(x.resumo)}</span>` : ""}</span><span class="data">${quando(x.em)}</span></li>`).join("")}</ul>`
      : vazio("Nenhuma atividade ainda."),
  );
}

export const tela = {
  id: "agentes",
  nome: "Agentes",
  render(ctx) {
    if (!ctx.agentes) ctx.carregarAgentes();
    const aba = ABAS.some(([a]) => a === ctx.rota[1]) ? ctx.rota[1] : "conectar";
    const corpo = aba === "memoria" ? memoriaTela(ctx) : aba === "atividade" ? atividade(ctx) : conectar(ctx);
    return `${cabeca("Agentes")}
      <div class="subbarra"><nav class="segmentos" aria-label="Seções">${ABAS.map(([a, n]) => `<a href="#agentes${a === "conectar" ? "" : "/" + a}" ${a === aba ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav></div>
      ${corpo}`;
  },
  acoes: {
    escopo: async (ctx, d, el) => {
      await ctx.pedir("/api/agentes/escopo", { id: d.id, escopo: el.value });
      await ctx.carregarAgentes();
    },
    desconectar: async (ctx, d) => {
      await ctx.pedir("/api/aparelhos/tirar", { id: d.id });
      await ctx.carregarAgentes();
    },
    copiar: async (ctx, d, el) => {
      const texto = el.closest(".trecho").querySelector("pre").textContent;
      try {
        await navigator.clipboard.writeText(texto);
        ctx.avisar("Copiado.");
      } catch {
        ctx.avisar("Selecione e copie o texto.");
      }
    },
    esquecer: async (ctx, d) => {
      const nota = memoria.notas.find((n) => n.caminho === d.caminho);
      let i = -1;
      const texto = nota.texto
        .split("\n")
        .filter((l) => !(l.startsWith("- ") && ++i === Number(d.i)))
        .join("\n");
      await ctx.pedir("/api/kb/salvar", { caminho: nota.caminho, texto });
      memoria.notas = null;
      ctx.redesenhar();
    },
  },
  forms: {
    "novo-agente": async (ctx, f) => {
      const r = await ctx.pedir("/api/agentes/criar", { nome: f.nome, escopo: f.escopo });
      await ctx.carregarAgentes();
      ctx.folha(
        `${ico("key-round", 18)} Chave de ${esc(f.nome)}`,
        `<p class="sobre">Esta chave aparece só agora. Escolha como conectar e cole no seu agente:</p>
        ${trechos(r.chave, r.raiz)
          .map(([nome, txt]) => `<div class="trecho"><div class="cartao-titulo" style="margin:14px 0 6px"><span style="font-size:14px">${nome}</span><button type="button" class="botao secundario mini" data-acao="copiar">${ico("copy", 13)}Copiar</button></div><pre class="codigo-trecho">${esc(txt)}</pre></div>`)
          .join("")}
        <p class="sobre">Depois peça ao agente: <b>“leia minhas memórias no RING Hub e me diga o que tenho hoje”</b>.</p>`,
      );
    },
    ensinar: async (ctx, f) => {
      const r = await ctx.pedir("/api/memoria/lembrar", { assunto: f.assunto, fato: f.fato, fonte: "Você" });
      ctx.avisar(r.novo ? "Guardado na memória." : "Isso já estava na memória.");
      memoria.notas = null;
      ctx.redesenhar();
    },
  },
};

// A memória muda por fora (um agente aprendeu algo): relê quando a KB avisar.
addEventListener("hub:kb", () => (memoria.notas = null));
