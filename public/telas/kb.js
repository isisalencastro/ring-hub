// KnowledgeBase: árvore de pastas, leitura, editor com prévia, backlinks, tags e grafo.
// Rotas: #kb (início), #kb/<caminho> (ler), #kb/<caminho>/editar, #kb/tag/<tag>, #kb/novo/<título>, #kb/grafo.
import { paraHtml, tituloDoCaminho, pastaDoCaminho, alternarCaixa, resolverLink, MODELOS } from "/nucleo/markdown.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes } from "../ui.js";

const nota = { caminho: null, texto: "", carregando: false, editada: 0 };

// Relê do disco se a nota mudou (no Obsidian, no VS Code ou em outro aparelho), menos enquanto você edita.
async function abrirNota(ctx, caminho, editada, editando) {
  if (nota.caminho === caminho && (nota.carregando || nota.editada === editada || editando)) return;
  Object.assign(nota, { caminho, texto: "", carregando: true, editada });
  try {
    nota.texto = (await ctx.pedir(`/api/kb/nota?caminho=${encodeURIComponent(caminho)}`)).texto;
  } catch (e) {
    nota.texto = null;
    ctx.avisar(e.message);
  }
  nota.carregando = false;
  ctx.redesenhar();
}

function arvore(kb, atual) {
  const raiz = { pastas: new Map(), notas: [] };
  const pegar = (caminho) => caminho.split("/").reduce((n, p) => (n.pastas.has(p) || n.pastas.set(p, { pastas: new Map(), notas: [] }), n.pastas.get(p)), raiz);
  for (const p of kb.pastas) pegar(p);
  for (const n of kb.notas) (pastaDoCaminho(n.caminho) ? pegar(pastaDoCaminho(n.caminho)) : raiz).notas.push(n);
  const aberta = (caminho) => atual?.startsWith(caminho + "/");
  const desenhar = (no, base) => `<ul>
    ${[...no.pastas].map(([nome, filho]) => `<li><details ${aberta(base + nome) || base === "" && no.pastas.size < 6 ? "open" : ""}><summary>${esc(nome)} <small>${contar(filho)}</small></summary>${desenhar(filho, `${base}${nome}/`)}</details></li>`).join("")}
    ${no.notas.map((n) => `<li><a href="#kb/${encodeURIComponent(n.caminho)}" ${n.caminho === atual ? 'aria-current="page"' : ""}>${esc(n.titulo)}</a></li>`).join("")}
  </ul>`;
  return `<nav class="kb-arvore" aria-label="Notas">${desenhar(raiz, "")}</nav>`;
}
const contar = (no) => no.notas.length + [...no.pastas.values()].reduce((s, f) => s + contar(f), 0);

function formNova(ctx, titulo = "", pasta = "") {
  return `
  <form data-form="nova" class="pilha">
    ${campo("Título", `<input name="titulo" required maxlength="120" value="${esc(titulo)}" placeholder="Como funciona o event loop">`)}
    ${campo("Modelo", `<select name="modelo" data-acao="modelo-pasta">${opcoes(MODELOS.map((m) => [m.id, m.nome]), "branco")}</select>`)}
    ${campo("Pasta", `<input name="pasta" list="kb-pastas" value="${esc(pasta)}" placeholder="(raiz)"><datalist id="kb-pastas">${ctx.kb.pastas.map((p) => `<option value="${esc(p)}">`).join("")}</datalist>`, "Pasta nova é criada sozinha.")}
    <div class="acoes-form"><button class="botao">Criar nota</button></div>
  </form>`;
}

function inicio(ctx) {
  const kb = ctx.kb;
  const recentes = [...kb.notas].sort((a, b) => b.editada - a.editada).slice(0, 12);
  const tags = new Map();
  for (const n of kb.notas) for (const t of n.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  return `
    ${cabeca("KnowledgeBase", `${kb.notas.length} notas em Markdown, no seu computador`, `${botao("Nova nota", "nota-nova")}${botaoSec("Grafo", "ir", { "data-para": "#kb/grafo" })}`)}
    <div class="kb-layout">
      ${arvore(kb, null)}
      <div>
        <form data-form="buscar" class="adicionar"><input type="search" name="q" placeholder="Buscar no texto de todas as notas" aria-label="Buscar nas notas" value="${esc(ctx.cache.kbBusca?.q ?? "")}"><button class="botao secundario">Buscar</button></form>
        ${ctx.cache.kbBusca ? secao(`Resultados para “${esc(ctx.cache.kbBusca.q)}”`, ctx.cache.kbBusca.achados.length ? `<ul class="lista resultados">${ctx.cache.kbBusca.achados.map((a) => `<li><a href="#kb/${encodeURIComponent(a.caminho)}"><b>${esc(a.titulo)}</b><small>${esc(a.trecho)}</small></a></li>`).join("")}</ul>` : vazio("Nada encontrado.")) : ""}
        ${secao("Modelos para quem programa", `<div class="modelos">${MODELOS.filter((m) => m.id !== "branco").map((m) => `<button type="button" class="modelo" data-acao="nota-nova" data-modelo="${m.id}">${esc(m.nome)}</button>`).join("")}</div>`)}
        ${secao("Editadas por último", recentes.length ? `<ul class="lista">${recentes.map((n) => `<li><a class="titulo" href="#kb/${encodeURIComponent(n.caminho)}">${esc(n.titulo)}</a><span class="data">${esc(pastaDoCaminho(n.caminho))}</span></li>`).join("")}</ul>` : vazio("Nenhuma nota."))}
        ${tags.size ? secao("Tags", `<div class="tags">${[...tags].sort((a, b) => b[1] - a[1]).map(([t, n]) => `<a href="#kb/tag/${encodeURIComponent(t)}" class="tag">#${esc(t)} <small>${n}</small></a>`).join("")}</div>`) : ""}
      </div>
    </div>`;
}

function porTag(ctx, tag) {
  const notas = ctx.kb.notas.filter((n) => n.tags.includes(tag));
  return `<a href="#kb" class="voltar">‹ KnowledgeBase</a>${cabeca(`#${esc(tag)}`, `${notas.length} notas`)}
    <ul class="lista">${notas.map((n) => `<li><a class="titulo" href="#kb/${encodeURIComponent(n.caminho)}">${esc(n.titulo)}</a><span class="data">${esc(pastaDoCaminho(n.caminho))}</span></li>`).join("")}</ul>`;
}

function ler(ctx, caminho, editando) {
  const info = ctx.kb.notas.find((n) => n.caminho === caminho);
  if (!info) return `<a href="#kb" class="voltar">‹ KnowledgeBase</a>${vazio("Esta nota não existe mais.")}`;
  abrirNota(ctx, caminho, info.editada, editando);
  const caminhos = ctx.kb.notas.map((n) => n.caminho);
  const titulo = tituloDoCaminho(caminho);
  const voltam = ctx.kb.notas.filter((n) => n.caminho !== caminho && n.links.some((l) => resolverLink(l, caminhos) === caminho));
  const vao = info.links.map((l) => resolverLink(l, caminhos)).filter(Boolean);
  const corpo = nota.carregando || nota.caminho !== caminho
    ? vazio("Abrindo…")
    : nota.texto === null
      ? vazio("Não deu para abrir.")
      : editando
        ? `<form data-form="salvar" class="editor"><input type="hidden" name="caminho" value="${esc(caminho)}">
            <div class="editor-barra"><button class="botao">Salvar</button><a class="botao secundario" href="#kb/${encodeURIComponent(caminho)}">Cancelar</a>
            <span class="sobre">Markdown. <code>[[Nota]]</code> liga notas, <code>#tag</code> marca assunto, <code>- [ ]</code> vira caixa.</span></div>
            <div class="editor-lados"><textarea name="texto" spellcheck="true" aria-label="Texto da nota" data-acao-tecla="editor">${esc(nota.texto)}</textarea>
            <div class="nota-html previa" aria-label="Prévia">${paraHtml(nota.texto, caminhos)}</div></div></form>`
        : `<article class="nota-html">${paraHtml(nota.texto, caminhos)}</article>`;
  return `
    <a href="#kb" class="voltar">‹ KnowledgeBase</a>
    <div class="kb-layout">
      ${arvore(ctx.kb, caminho)}
      <div>
        ${cabeca(esc(titulo), esc(pastaDoCaminho(caminho) || "raiz"), editando ? "" : `<a class="botao" href="#kb/${encodeURIComponent(caminho)}/editar">Editar</a>${botaoSec("Renomear ou mover", "nota-mover", { "data-caminho": caminho })}${botaoSec("Apagar", "nota-apagar", { "data-caminho": caminho, "data-confirmar": "Mandar para a lixeira?" })}`)}
        ${corpo}
        ${!editando && (voltam.length || vao.length) ? `<div class="colunas">
          ${secao("Notas que citam esta", voltam.length ? `<ul class="lista">${voltam.map((n) => `<li><a class="titulo" href="#kb/${encodeURIComponent(n.caminho)}">${esc(n.titulo)}</a></li>`).join("")}</ul>` : vazio("Nenhuma ainda."))}
          ${secao("Esta nota cita", vao.length ? `<ul class="lista">${[...new Set(vao)].map((c) => `<li><a class="titulo" href="#kb/${encodeURIComponent(c)}">${esc(tituloDoCaminho(c))}</a></li>`).join("")}</ul>` : vazio("Nenhuma."))}
        </div>` : ""}
      </div>
    </div>`;
}

// Grafo: força simples (repulsão entre todos, mola nos links), calculado uma vez e desenhado em SVG.
function grafo(ctx) {
  const notas = ctx.kb.notas;
  const caminhos = notas.map((n) => n.caminho);
  const indice = new Map(caminhos.map((c, i) => [c, i]));
  const arestas = [];
  notas.forEach((n, i) => n.links.forEach((l) => {
    const j = indice.get(resolverLink(l, caminhos));
    if (j !== undefined && j !== i) arestas.push([i, j]);
  }));
  const grau = notas.map((_, i) => arestas.filter(([a, b]) => a === i || b === i).length);
  const N = notas.length;
  const pos = notas.map((_, i) => ({ x: Math.cos(i * 2.4) * (50 + i * 3), y: Math.sin(i * 2.4) * (50 + i * 3), vx: 0, vy: 0 }));
  const passos = N > 400 ? 60 : 200;
  for (let it = 0; it < passos; it++) {
    for (let a = 0; a < N; a++)
      for (let b = a + 1; b < N; b++) {
        const dx = pos[a].x - pos[b].x;
        const dy = pos[a].y - pos[b].y;
        const d2 = Math.max(dx * dx + dy * dy, 25);
        const f = 900 / d2;
        pos[a].vx += dx * f * 0.05; pos[a].vy += dy * f * 0.05;
        pos[b].vx -= dx * f * 0.05; pos[b].vy -= dy * f * 0.05;
      }
    for (const [a, b] of arestas) {
      const dx = pos[b].x - pos[a].x;
      const dy = pos[b].y - pos[a].y;
      pos[a].vx += dx * 0.01; pos[a].vy += dy * 0.01;
      pos[b].vx -= dx * 0.01; pos[b].vy -= dy * 0.01;
    }
    for (const p of pos) {
      p.vx -= p.x * 0.002; p.vy -= p.y * 0.002;
      p.x += p.vx; p.y += p.vy;
      p.vx *= 0.6; p.vy *= 0.6;
    }
  }
  const xs = pos.map((p) => p.x);
  const ys = pos.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs, 0) - 90, Math.max(...xs, 0) + 90, Math.min(...ys, 0) - 30, Math.max(...ys, 0) + 30];
  return `<a href="#kb" class="voltar">‹ KnowledgeBase</a>${cabeca("Grafo", `${N} notas, ${arestas.length} ligações`)}
    ${N ? `<svg class="grafo" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" role="img" aria-label="Grafo das notas">
      ${arestas.map(([a, b]) => `<line x1="${pos[a].x}" y1="${pos[a].y}" x2="${pos[b].x}" y2="${pos[b].y}"/>`).join("")}
      ${notas.map((n, i) => `<a href="#kb/${encodeURIComponent(n.caminho)}"><circle cx="${pos[i].x}" cy="${pos[i].y}" r="${4 + Math.min(10, grau[i] * 1.5)}"/><text x="${pos[i].x}" y="${pos[i].y - 9 - Math.min(10, grau[i] * 1.5)}">${esc(n.titulo.slice(0, 28))}</text></a>`).join("")}
    </svg>` : vazio("Sem notas ainda.")}`;
}

export const tela = {
  id: "kb",
  nome: "KnowledgeBase",
  render(ctx) {
    if (!ctx.kb) {
      ctx.carregarKb().then(ctx.redesenhar, (e) => ctx.avisar(e.message));
      return vazio("Abrindo a KnowledgeBase…");
    }
    const [, a, b] = ctx.rota;
    if (!a) return inicio(ctx);
    if (a === "grafo") return grafo(ctx);
    if (a === "tag") return porTag(ctx, b);
    if (a === "novo") {
      queueMicrotask(() => ctx.folha("Nova nota", formNova(ctx, b ?? "")));
      return inicio(ctx);
    }
    return ler(ctx, a, b === "editar");
  },
  montar(ctx, el) {
    // Prévia ao vivo no editor e Ctrl+S para salvar.
    const area = el.querySelector(".editor textarea");
    if (!area) return;
    const previa = el.querySelector(".previa");
    const caminhos = ctx.kb.notas.map((n) => n.caminho);
    let t;
    area.addEventListener("input", () => {
      nota.texto = area.value;
      clearTimeout(t);
      t = setTimeout(() => (previa.innerHTML = paraHtml(area.value, caminhos)), 150);
    });
    area.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "s") {
        ev.preventDefault();
        area.form.requestSubmit();
      }
    });
  },
  acoes: {
    ir: (ctx, d) => ctx.navegar(d.para),
    "nota-nova": (ctx, d) => {
      ctx.folha("Nova nota", formNova(ctx));
      if (d.modelo) {
        const sel = document.querySelector('#folha [name="modelo"]');
        sel.value = d.modelo;
        document.querySelector('#folha [name="pasta"]').value = MODELOS.find((m) => m.id === d.modelo).pasta;
      }
    },
    "modelo-pasta": (ctx, d, el) => {
      const pasta = el.form.querySelector('[name="pasta"]');
      if (!pasta.value || MODELOS.some((m) => m.pasta === pasta.value)) pasta.value = MODELOS.find((m) => m.id === el.value)?.pasta ?? "";
    },
    "nota-mover": (ctx, d) =>
      ctx.folha(
        "Renomear ou mover",
        `<form data-form="mover" class="pilha"><input type="hidden" name="de" value="${esc(d.caminho)}">
          ${campo("Caminho", `<input name="para" required value="${esc(d.caminho)}">`, "Pasta/Título.md. Os [[links]] para esta nota são atualizados.")}
          <div class="acoes-form"><button class="botao">Salvar</button></div></form>`,
      ),
    "nota-apagar": async (ctx, d) => {
      await ctx.pedir("/api/kb/apagar", { caminho: d.caminho });
      await ctx.carregarKb(true);
      ctx.navegar("#kb");
    },
  },
  forms: {
    nova: async (ctx, f) => {
      const modelo = MODELOS.find((m) => m.id === f.modelo) ?? MODELOS[0];
      const nome = f.titulo.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim();
      const pasta = String(f.pasta ?? "").trim().replace(/^\/+|\/+$/g, "");
      const r = await ctx.pedir("/api/kb/salvar", { caminho: `${pasta ? pasta + "/" : ""}${nome}.md`, texto: modelo.texto(f.titulo, ctx.hoje()), nova: true });
      await ctx.carregarKb(true);
      ctx.navegar(`#kb/${encodeURIComponent(r.caminho)}/editar`);
    },
    salvar: async (ctx, f) => {
      await ctx.pedir("/api/kb/salvar", { caminho: f.caminho, texto: f.texto });
      nota.texto = f.texto;
      await ctx.carregarKb(true);
      nota.editada = ctx.kb.notas.find((n) => n.caminho === f.caminho)?.editada ?? 0;
      ctx.navegar(`#kb/${encodeURIComponent(f.caminho)}`);
      return false;
    },
    mover: async (ctx, f) => {
      const para = /\.md$/i.test(f.para) ? f.para : `${f.para}.md`;
      const r = await ctx.pedir("/api/kb/mover", { de: f.de, para });
      nota.caminho = null;
      await ctx.carregarKb(true);
      ctx.fecharFolha();
      ctx.navegar(`#kb/${encodeURIComponent(r.caminho)}`);
    },
    buscar: async (ctx, f) => {
      ctx.cache.kbBusca = f.q.trim() ? { q: f.q.trim(), achados: await ctx.pedir(`/api/kb/busca?q=${encodeURIComponent(f.q.trim())}`) } : null;
      ctx.redesenhar();
      return false;
    },
  },
};

// Marcar caixa na leitura grava direto no arquivo.
document.addEventListener("change", async (ev) => {
  const caixa = ev.target.closest(".nota-html:not(.previa) input[data-caixa]");
  if (!caixa || !nota.caminho || nota.texto == null) return;
  const ctx = window.__hub;
  nota.texto = alternarCaixa(nota.texto, Number(caixa.dataset.caixa));
  try {
    await ctx.pedir("/api/kb/salvar", { caminho: nota.caminho, texto: nota.texto });
    await ctx.carregarKb(true);
    nota.editada = ctx.kb.notas.find((n) => n.caminho === nota.caminho)?.editada ?? 0;
  } catch (e) {
    ctx.avisar(e.message);
  }
});
