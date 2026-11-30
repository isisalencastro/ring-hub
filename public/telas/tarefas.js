import { etiquetasDe, estadoTarefa, pesoPrioridade, atrasada } from "/nucleo/vida.mjs";
import { esc, cabeca, vazio, opcoes, ico } from "../ui.js";
import * as comp from "../componentes.js";

const COLUNAS = [
  ["afazer", "A fazer"],
  ["andamento", "Em andamento"],
  ["feito", "Feito"],
];

const ordenar = (a, b) => (a.data ?? "9999").localeCompare(b.data ?? "9999") || pesoPrioridade(a.prioridade) - pesoPrioridade(b.prioridade) || (a.hora ?? "99").localeCompare(b.hora ?? "99");

export const tela = {
  id: "tarefas",
  nome: "Tarefas",
  render(ctx) {
    const filtro = (ctx.cache.tarefas ??= { etiqueta: "", escopo: "", modo: "lista", busca: "", filtrar: false });
    const dia = ctx.hoje();
    const todas = ctx.estado.tarefas.filter(
      (t) =>
        (!filtro.etiqueta || t.etiquetas.includes(filtro.etiqueta)) &&
        (!filtro.escopo || t.escopo === filtro.escopo) &&
        (!filtro.busca || t.titulo.toLowerCase().includes(filtro.busca.toLowerCase())),
    );
    const etiquetas = etiquetasDe(ctx.estado.tarefas);
    const barra = `
      <div class="subbarra">
        <div class="segmentos" role="group">
          <button type="button" data-acao="modo" data-modo="lista" aria-pressed="${filtro.modo === "lista"}">${ico("list", 14)}Lista</button>
          <button type="button" data-acao="modo" data-modo="quadro" aria-pressed="${filtro.modo === "quadro"}">${ico("columns-3", 14)}Quadro</button>
        </div>
        <button type="button" class="link" data-acao="mostrar-filtros" style="display:inline-flex;gap:4px;align-items:center;text-decoration:none">${ico("filter", 14)}Filtrar</button>
        <div class="direita"><button type="button" class="link" data-acao="tarefa-nova">Data, prioridade ou tipo</button></div>
      </div>
      ${filtro.filtrar || filtro.etiqueta || filtro.escopo || filtro.busca ? `<div class="filtros" style="margin:-6px 0 14px">
        <input type="search" placeholder="Buscar" value="${esc(filtro.busca)}" data-acao="filtrar" data-campo="busca" aria-label="Buscar tarefa">
        <select data-acao="filtrar" data-campo="etiqueta" aria-label="Etiqueta">${opcoes(etiquetas.map((e) => [e, `#${e}`]), filtro.etiqueta, "Todas as etiquetas")}</select>
        <select data-acao="filtrar" data-campo="escopo" aria-label="Tipo">${opcoes([["pessoal", "Pessoal"], ["profissional", "Profissional"]], filtro.escopo, "Pessoal e profissional")}</select>
      </div>` : ""}`;
    let corpo;
    if (filtro.modo === "quadro") {
      const avulsas = todas.filter((t) => !t.recorrencia);
      corpo = `<div class="quadro">${COLUNAS.map(
        ([id, nome]) => `
        <section class="coluna" aria-label="${nome}">
          <h2>${nome} <span class="conta">${avulsas.filter((t) => estadoTarefa(t) === id).length}</span></h2>
          <ul class="lista">${avulsas.filter((t) => estadoTarefa(t) === id).sort(ordenar).map((t) => `${comp.linhaTarefa(t, dia).replace(/<\/li>\s*$/, `<div class="mover">${COLUNAS.filter(([c]) => c !== id).map(([c, n]) => `<button type="button" data-acao="mover-tarefa" data-id="${t.id}" data-para="${c}">${n}</button>`).join("")}</div></li>`)}`).join("") || `<li class="vazio">Nada aqui.</li>`}</ul>
        </section>`,
      ).join("")}</div>`;
    } else {
      const abertas = todas.filter((t) => !t.recorrencia && !t.feita).sort(ordenar);
      const grupos = [
        ["Atrasadas", abertas.filter((t) => atrasada(t, dia)), true],
        ["Hoje", abertas.filter((t) => t.data === dia), true],
        ["Próximas", abertas.filter((t) => t.data && t.data > dia), true],
        ["Sem data", abertas.filter((t) => !t.data), true],
        ["Repetem", todas.filter((t) => t.recorrencia), true],
        ["Concluídas", todas.filter((t) => !t.recorrencia && t.feita).sort((a, b) => (b.feitaEm ?? "").localeCompare(a.feitaEm ?? "")).slice(0, 30), false],
      ];
      const abertosGuardados = (ctx.cache.gruposTarefas ??= {});
      corpo =
        grupos
          .filter(([, l]) => l.length)
          .map(([nome, lista, aberto]) => `<details class="grupo" data-grupo="${nome}" ${(abertosGuardados[nome] ?? aberto) ? "open" : ""}><summary>${ico("chevron-down", 16)}${nome} <span class="conta">${lista.length}</span></summary><div class="cartao">${comp.listaTarefas(lista, dia)}</div></details>`)
          .join("") || vazio("Nenhuma tarefa. Escreva acima do jeito que você falaria.");
    }
    return `
      ${cabeca("Tarefas")}
      ${comp.campoCaptura('Nova tarefa: "estudar react amanhã 19h #estudos", "pagar internet todo dia 10"')}
      <div style="height:12px"></div>
      ${barra}
      ${corpo}`;
  },
  acoes: {
    ...comp.acoes,
    filtrar: (ctx, d, el) => {
      ctx.cache.tarefas[d.campo] = el.value;
      ctx.redesenhar();
      if (d.campo === "busca") document.querySelector('[data-campo="busca"]')?.focus();
    },
    "mostrar-filtros": (ctx) => {
      ctx.cache.tarefas.filtrar = !ctx.cache.tarefas.filtrar;
      ctx.redesenhar();
    },
    modo: (ctx, d) => {
      ctx.cache.tarefas.modo = d.modo;
      ctx.redesenhar();
    },
    "mover-tarefa": (ctx, d) => {
      const dados = d.para === "feito" ? { feita: true, feitaEm: ctx.hoje(), andamento: null } : d.para === "andamento" ? { feita: false, feitaEm: null, andamento: true } : { feita: false, feitaEm: null, andamento: null };
      return ctx.mudar("tarefas", d.id, dados);
    },
  },
  montar(ctx, el) {
    // Lembra quais grupos ficaram abertos ou fechados.
    el.querySelectorAll("details.grupo").forEach((d) => d.addEventListener("toggle", () => (ctx.cache.gruposTarefas[d.dataset.grupo] = d.open)));
  },
  forms: comp.forms,
};
