import { CORES } from "/nucleo/esquemas.mjs";
import { COLUNAS, RESPOSTAS, cartoesParaHoje, formatarMinutos, minutosPorMateria, proximasProvas, responder, revisaoNova, pastaDaMateria } from "/nucleo/estudos.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, seletorCor, diaCurto, barra, opcoes, ico } from "../ui.js";
import { somarDias } from "/nucleo/datas.mjs";
import { ringo } from "../marca.js";

const formMateria = (m = {}) => `
  <form data-form="materia" class="pilha">
    ${m.id ? `<input type="hidden" name="id" value="${m.id}">` : ""}
    ${campo("Matéria", `<input name="titulo" required maxlength="80" value="${esc(m.titulo ?? "")}" placeholder="Estruturas de dados, React, Inglês">`)}
    ${campo("Cor", seletorCor(m.cor ?? CORES[0]))}
    <div class="acoes-form"><button class="botao">${m.id ? "Salvar" : "Criar matéria"}</button>
    ${m.id ? `<button type="button" class="botao secundario" data-acao="materia-arquivar" data-id="${m.id}">${m.arquivada ? "Desarquivar" : "Arquivar"}</button>
    <button type="button" class="botao perigo" data-acao="materia-apagar" data-id="${m.id}" data-confirmar="Apagar com cartões e tópicos?">Apagar</button>` : ""}</div>
  </form>`;

const formCartao = (materias, c = {}, materia) => `
  <form data-form="cartao" class="pilha">
    ${c.id ? `<input type="hidden" name="id" value="${c.id}">` : ""}
    ${campo("Matéria", `<select name="materia" required>${opcoes(materias.map((m) => [m.id, m.titulo]), c.materia ?? materia)}</select>`)}
    ${campo("Frente (pergunta)", `<textarea name="frente" required rows="2" maxlength="1000">${esc(c.frente ?? "")}</textarea>`)}
    ${campo("Verso (resposta)", `<textarea name="verso" required rows="4" maxlength="4000">${esc(c.verso ?? "")}</textarea>`)}
    <div class="acoes-form"><button class="botao">${c.id ? "Salvar" : "Criar cartão"}</button>
    ${c.id ? `<button type="button" class="botao perigo" data-acao="cartao-apagar" data-id="${c.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

// Dias seguidos com estudo registrado até hoje (hoje ainda em aberto não quebra).
function diasSeguidos(sessoes, dia) {
  const dias = new Set(sessoes.map((s) => s.data));
  let n = 0;
  for (let d = dia, i = 0; i < 3660; i++, d = somarDias(d, -1)) {
    if (dias.has(d)) n++;
    else if (d !== dia) break;
  }
  return n;
}

// O painel da esquerda, como na RING: dias seguidos, minutos da semana, revisar e as matérias.
function painel(ctx, atual) {
  const e = ctx.estado;
  const dia = ctx.hoje();
  const minutos = minutosPorMateria(e.sessoes, dia, 7);
  const total = [...minutos.values()].reduce((a, b) => a + b, 0);
  const pendentes = cartoesParaHoje(e.cartoes, dia);
  const materias = e.materias.filter((m) => !m.arquivada || m.id === atual);
  return `<aside class="coluna-pilha">
    <div class="mini-blocos">
      <div><b>${ico("flame", 15)} ${diasSeguidos(e.sessoes, dia)}</b><small>dias seguidos</small></div>
      <div><b>${formatarMinutos(total)}</b><small>nesta semana</small></div>
    </div>
    ${pendentes.length ? `<a href="#estudos/revisar" class="botao cheio">${ico("layers", 15)}Revisar ${pendentes.length} ${pendentes.length === 1 ? "cartão" : "cartões"}</a>` : `<span class="botao secundario cheio" aria-disabled="true">${ico("layers", 15)}Nada para revisar hoje</span>`}
    <ul class="lista-materias">
      ${materias.map((m) => `<li data-cor="${m.cor}"><a href="#estudos/materia/${m.id}" ${m.id === atual ? 'aria-current="page"' : ""}><span class="bolinha"></span>${esc(m.titulo)}<small>${formatarMinutos(minutos.get(m.id) ?? 0)}</small></a></li>`).join("")}
    </ul>
    <button type="button" class="link" data-acao="materia-nova" style="justify-self:start;display:inline-flex;gap:4px;align-items:center">${ico("plus", 14)}Nova matéria</button>
  </aside>`;
}

function visaoGeral(ctx) {
  const e = ctx.estado;
  const dia = ctx.hoje();
  const minutos = minutosPorMateria(e.sessoes, dia, 7);
  const maior = Math.max(1, ...minutos.values());
  const provas = proximasProvas(e.materias, dia).slice(0, 6);
  if (!e.materias.length)
    return `<section class="cartao parabens">${ico("graduation-cap", 32)}<h2>Comece pela primeira matéria</h2><p class="sobre">Uma para cada assunto: faculdade, curso, linguagem nova. Cada matéria tem provas, links, quadro de tópicos, cartões e páginas na KnowledgeBase.</p>${botao(`${ico("plus", 15)}Nova matéria`, "materia-nova")}</section>`;
  return `
    <div class="coluna-pilha">
      ${secao("Próximas provas", provas.length ? `<ul class="lista">${provas.map((p) => `<li data-cor="${p.materia.cor}"><span class="bolinha"></span><span class="titulo">${esc(p.titulo)} <small>${esc(p.materia.titulo)}</small></span><span class="data">${diaCurto(p.data)} · ${p.faltam === 0 ? "hoje" : `em ${p.faltam} d`}</span></li>`).join("")}</ul>` : vazio("Nenhuma prova marcada."))}
      ${secao(
        "Tempo por matéria (7 dias)",
        minutos.size
          ? `<ul class="barras">${[...minutos]
              .sort((a, b) => b[1] - a[1])
              .map(([id, min]) => {
                const m = e.materias.find((x) => x.id === id);
                return `<li data-cor="${m?.cor ?? "azul"}"><span>${esc(m?.titulo ?? "Matéria apagada")}</span>${barra(min / maior)}<b>${formatarMinutos(min)}</b></li>`;
              })
              .join("")}</ul>`
          : vazio("Use o foco com uma matéria ou registre minutos na página dela."),
      )}
    </div>`;
}

const ABAS = [
  ["visao", "Visão"],
  ["quadro", "Quadro"],
  ["cartoes", "Cartões"],
  ["paginas", "Páginas"],
];

function materia(ctx, id, aba = "visao") {
  const e = ctx.estado;
  const m = e.materias.find((x) => x.id === id);
  if (!m) return vazio("Matéria não encontrada.") + `<a href="#estudos">Voltar</a>`;
  const dia = ctx.hoje();
  const semana = minutosPorMateria(e.sessoes, dia, 7).get(id) ?? 0;
  const total = e.sessoes.filter((s) => s.materia === id).reduce((a, s) => a + s.minutos, 0);
  let corpo = "";
  if (aba === "visao") {
    corpo = `
      <div class="numeros" style="margin:0">
        <div><span class="rotulo">Esta semana</span><b>${formatarMinutos(semana)}</b></div>
        <div><span class="rotulo">No total</span><b>${formatarMinutos(total)}</b></div>
        <div><span class="rotulo">Cartões hoje</span><b>${cartoesParaHoje(e.cartoes, dia, id).length}</b></div>
      </div>
      <section class="cartao">
        <div class="acoes-form">
          <button type="button" class="botao" data-acao="foco-iniciar" data-materia="${id}" data-assunto="${esc(m.titulo)}">${ico("play", 15)}Estudar agora (foco)</button>
        </div>
        <form data-form="minutos" class="adicionar"><input type="hidden" name="materia" value="${id}">
          <input name="minutos" type="number" min="1" max="1440" required placeholder="Minutos" aria-label="Minutos estudados">
          <input name="data" type="date" value="${dia}" aria-label="Dia"><button class="botao secundario">Registrar estudo</button></form>
      </section>
      ${secao(
        "Provas e entregas",
        `${m.provas.length ? `<ul class="lista">${[...m.provas].sort((a, b) => a.data.localeCompare(b.data)).map((p, i) => `<li class="${p.data < dia ? "passou" : ""}"><span class="titulo">${esc(p.titulo)}</span><span class="data">${diaCurto(p.data)}</span><button type="button" class="apagar" data-acao="prova-apagar" data-id="${id}" data-i="${m.provas.indexOf(p)}" aria-label="Apagar">${ico("x", 15)}</button></li>`).join("")}</ul>` : ""}
         <form data-form="prova" class="adicionar"><input type="hidden" name="materia" value="${id}"><input name="titulo" required placeholder="Prova 1, trabalho final" aria-label="Prova"><input name="data" type="date" required aria-label="Data"><button class="botao secundario">Adicionar</button></form>`,
      )}
      ${secao(
        "Links",
        `${m.links.length ? `<ul class="lista">${m.links.map((l, i) => `<li><a class="titulo" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.titulo)}</a><button type="button" class="apagar" data-acao="link-apagar" data-id="${id}" data-i="${i}" aria-label="Apagar">${ico("x", 15)}</button></li>`).join("")}</ul>` : ""}
         <form data-form="link" class="adicionar"><input type="hidden" name="materia" value="${id}"><input name="titulo" required placeholder="Nome" aria-label="Nome do link"><input name="url" type="url" required placeholder="https://" aria-label="Endereço"><button class="botao secundario">Adicionar</button></form>`,
      )}`;
  } else if (aba === "quadro") {
    const topicos = e.topicos.filter((t) => t.materia === id);
    corpo = `
      <form data-form="topico" class="adicionar"><input type="hidden" name="materia" value="${id}"><input name="titulo" required maxlength="200" placeholder="Novo tópico (ex.: árvores binárias)" aria-label="Novo tópico"><button class="botao">Adicionar</button></form>
      <div class="quadro">${COLUNAS.map(
        ([col, nome], i) => `<section class="coluna"><h2>${nome} <span class="conta">${topicos.filter((t) => t.coluna === col).length}</span></h2>
        <ul class="lista">${topicos
          .filter((t) => t.coluna === col)
          .map(
            (t) => `<li><span class="titulo">${esc(t.titulo)}</span>
            ${i > 0 ? `<button type="button" class="mini-botao" data-acao="topico-mover" data-id="${t.id}" data-para="${COLUNAS[i - 1][0]}" aria-label="Voltar para ${COLUNAS[i - 1][1]}">‹</button>` : ""}
            ${i < 3 ? `<button type="button" class="mini-botao" data-acao="topico-mover" data-id="${t.id}" data-para="${COLUNAS[i + 1][0]}" aria-label="Avançar para ${COLUNAS[i + 1][1]}">›</button>` : ""}
            <button type="button" class="apagar" data-acao="topico-apagar" data-id="${t.id}" data-confirmar="?" aria-label="Apagar">${ico("x", 15)}</button></li>`,
          )
          .join("")}</ul></section>`,
      ).join("")}</div>`;
  } else if (aba === "cartoes") {
    const cartoes = e.cartoes.filter((c) => c.materia === id);
    const hojeN = cartoesParaHoje(e.cartoes, dia, id).length;
    corpo = `
      <div class="acoes-form">${botao("Novo cartão", "cartao-novo", { "data-materia": id })}${hojeN ? botaoSec(`Revisar ${hojeN} agora`, "ir", { "data-para": `#estudos/revisar/${id}` }) : ""}</div>
      ${cartoes.length ? `<ul class="lista">${cartoes.map((c) => `<li><button type="button" class="texto-linha" data-acao="cartao-editar" data-id="${c.id}"><span class="titulo">${esc(c.frente)}</span><span class="meta"><span>próxima: ${c.revisao.proxima <= dia ? "hoje" : diaCurto(c.revisao.proxima)}</span><span>${c.revisao.repeticoes} acertos seguidos</span></span></button></li>`).join("")}</ul>` : vazio("Cartões são perguntas e respostas que voltam no dia certo para você não esquecer (revisão espaçada).")}`;
  } else {
    if (!ctx.kb) {
      ctx.carregarKb().then(ctx.redesenhar);
      corpo = vazio("Carregando páginas…");
    } else {
      const pasta = pastaDaMateria(m.titulo);
      const paginas = ctx.kb.notas.filter((n) => n.caminho.startsWith(pasta + "/"));
      corpo = `
        <p class="sobre">As páginas desta matéria são notas da KnowledgeBase, na pasta <code>${esc(pasta)}</code>.</p>
        <form data-form="pagina" class="adicionar"><input type="hidden" name="pasta" value="${esc(pasta)}"><input name="titulo" required maxlength="120" placeholder="Título da página (ex.: Aula 3 - Pilhas)" aria-label="Título da página"><button class="botao">Criar página</button></form>
        ${paginas.length ? `<ul class="lista">${paginas.map((n) => `<li><a class="titulo" href="#kb/${encodeURIComponent(n.caminho)}">${esc(n.titulo)}</a><span class="data">${new Date(n.editada).toLocaleDateString("pt-BR")}</span></li>`).join("")}</ul>` : vazio("Nenhuma página ainda.")}`;
    }
  }
  return `
    <div data-cor="${m.cor}" class="cabeca-materia">
      <h2>${esc(m.titulo)}</h2>
      <button type="button" class="redondo mini" data-acao="materia-editar" data-id="${id}" aria-label="Editar matéria">${ico("pencil", 14)}</button>
      <nav class="segmentos" aria-label="Seções da matéria">${ABAS.map(([a, n]) => `<a href="#estudos/materia/${id}/${a}" ${a === aba ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
    </div>
    ${corpo}`;
}

function revisar(ctx, materiaId) {
  const dia = ctx.hoje();
  const fila = cartoesParaHoje(ctx.estado.cartoes, dia, materiaId);
  const voltar = materiaId ? `#estudos/materia/${materiaId}/cartoes` : "#estudos";
  if (!fila.length) return `<section class="cartao parabens">${ringo("comemorando", 96)}<h2>Nada para revisar hoje</h2><p class="sobre">Os cartões voltam sozinhos no dia certo.</p><a href="${voltar}" class="botao secundario">Voltar</a></section>`;
  const c = fila[0];
  const m = ctx.estado.materias.find((x) => x.id === c.materia);
  const mostrando = ctx.cache.revelado === c.id;
  return `
    <div class="cabeca-materia"><h2 style="--h:var(--marinho)">Revisão</h2><span class="conta">${fila.length} ${fila.length === 1 ? "cartão" : "cartões"} hoje</span></div>
    <article class="flashcard" data-cor="${m?.cor ?? "azul"}">
      <p class="sobre">${esc(m?.titulo ?? "")}</p>
      <p class="frente">${esc(c.frente)}</p>
      ${mostrando ? `<hr><p class="verso">${esc(c.verso)}</p>` : ""}
    </article>
    ${
      mostrando
        ? `<div class="respostas">${RESPOSTAS.map(([n, nome]) => `<button type="button" class="botao ${n === 0 ? "perigo" : n === 2 ? "" : "secundario"}" data-acao="responder" data-id="${c.id}" data-r="${n}">${nome}</button>`).join("")}</div>`
        : `<div class="respostas">${botao("Mostrar resposta", "revelar", { "data-id": c.id })}</div>`
    }`;
}

export const tela = {
  id: "estudos",
  nome: "Estudos",
  render(ctx) {
    const [, sub, id, aba] = ctx.rota;
    const corpo = sub === "materia" ? materia(ctx, id, aba) : sub === "revisar" ? revisar(ctx, id) : visaoGeral(ctx);
    return `${cabeca("Estudos")}<div class="grade lateral">${painel(ctx, sub === "materia" ? id : null)}<div class="coluna-pilha">${corpo}</div></div>`;
  },
  acoes: {
    ir: (ctx, d) => ctx.navegar(d.para),
    "materia-nova": (ctx) => ctx.folha("Nova matéria", formMateria()),
    "materia-editar": (ctx, d) => ctx.folha("Matéria", formMateria(ctx.estado.materias.find((m) => m.id === d.id))),
    "materia-arquivar": async (ctx, d) => {
      const m = ctx.estado.materias.find((x) => x.id === d.id);
      if (await ctx.mudar("materias", m.id, { arquivada: m.arquivada ? null : true })) ctx.fecharFolha();
    },
    "materia-apagar": async (ctx, d) => {
      const e = ctx.estado;
      const filhos = [...e.cartoes.filter((c) => c.materia === d.id).map((c) => ["cartoes", c.id]), ...e.topicos.filter((t) => t.materia === d.id).map((t) => ["topicos", t.id])];
      if (await ctx.lote([...filhos.map(([colecao, id]) => ({ tipo: "apagar", colecao, id })), { tipo: "apagar", colecao: "materias", id: d.id }])) {
        ctx.fecharFolha();
        ctx.navegar("#estudos");
      }
    },
    "prova-apagar": (ctx, d) => {
      const m = ctx.estado.materias.find((x) => x.id === d.id);
      return ctx.mudar("materias", m.id, { provas: m.provas.toSpliced(Number(d.i), 1) });
    },
    "link-apagar": (ctx, d) => {
      const m = ctx.estado.materias.find((x) => x.id === d.id);
      return ctx.mudar("materias", m.id, { links: m.links.toSpliced(Number(d.i), 1) });
    },
    "topico-mover": (ctx, d) => ctx.mudar("topicos", d.id, { coluna: d.para }),
    "topico-apagar": (ctx, d) => ctx.apagar("topicos", d.id),
    "cartao-novo": (ctx, d) => {
      const materias = ctx.estado.materias.filter((m) => !m.arquivada);
      if (!materias.length) return ctx.avisar("Crie uma matéria antes.");
      ctx.folha("Novo cartão", formCartao(materias, {}, d.materia));
    },
    "cartao-editar": (ctx, d) => ctx.folha("Cartão", formCartao(ctx.estado.materias, ctx.estado.cartoes.find((c) => c.id === d.id))),
    "cartao-apagar": async (ctx, d) => (await ctx.apagar("cartoes", d.id)) && ctx.fecharFolha(),
    revelar: (ctx, d) => {
      ctx.cache.revelado = d.id;
      ctx.redesenhar();
    },
    responder: (ctx, d) => {
      const c = ctx.estado.cartoes.find((x) => x.id === d.id);
      const dia = ctx.hoje();
      ctx.cache.revelado = null;
      return ctx.lote([
        { tipo: "mudar", colecao: "cartoes", id: c.id, dados: { revisao: responder(c.revisao, Number(d.r), dia) } },
        { tipo: "criar", colecao: "revisoes", dados: { data: dia, cartao: c.id, resposta: Number(d.r) } },
      ]);
    },
  },
  forms: {
    materia: (ctx, f) => (f.id ? ctx.mudar("materias", f.id, { titulo: f.titulo, cor: f.cor }) : ctx.criar("materias", { titulo: f.titulo, cor: f.cor, provas: [], links: [] })),
    minutos: (ctx, f) => ctx.criar("sessoes", { materia: f.materia, data: f.data || ctx.hoje(), minutos: Number(f.minutos) }),
    prova: (ctx, f) => {
      const m = ctx.estado.materias.find((x) => x.id === f.materia);
      return ctx.mudar("materias", m.id, { provas: [...m.provas, { titulo: f.titulo, data: f.data }] });
    },
    link: (ctx, f) => {
      const m = ctx.estado.materias.find((x) => x.id === f.materia);
      return ctx.mudar("materias", m.id, { links: [...m.links, { titulo: f.titulo, url: f.url }] });
    },
    topico: (ctx, f) => ctx.criar("topicos", { materia: f.materia, titulo: f.titulo, coluna: "estudar" }),
    cartao: (ctx, f) => (f.id ? ctx.mudar("cartoes", f.id, { materia: f.materia, frente: f.frente, verso: f.verso }) : ctx.criar("cartoes", { materia: f.materia, frente: f.frente, verso: f.verso, revisao: revisaoNova(ctx.hoje()) })),
    pagina: async (ctx, f) => {
      const caminho = `${f.pasta}/${f.titulo.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim()}.md`;
      const r = await ctx.pedir("/api/kb/salvar", { caminho, texto: `# ${f.titulo}\n\n`, nova: true });
      await ctx.carregarKb(true);
      ctx.navegar(`#kb/${encodeURIComponent(r.caminho)}/editar`);
    },
  },
};
