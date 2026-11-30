import { etiquetasDe, estadoTarefa, pesoPrioridade, atrasada } from "/nucleo/vida.mjs";
import { esc, cabeca, secao, vazio, botao, opcoes } from "../ui.js";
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
    const filtro = (ctx.cache.tarefas ??= { etiqueta: "", escopo: "", modo: "lista", busca: "" });
    const dia = ctx.hoje();
    const todas = ctx.estado.tarefas.filter(
      (t) =>
        (!filtro.etiqueta || t.etiquetas.includes(filtro.etiqueta)) &&
        (!filtro.escopo || t.escopo === filtro.escopo) &&
        (!filtro.busca || t.titulo.toLowerCase().includes(filtro.busca.toLowerCase())),
    );
    const etiquetas = etiquetasDe(ctx.estado.tarefas);
    const filtros = `
      <div class="filtros">
        <input type="search" placeholder="Buscar" value="${esc(filtro.busca)}" data-acao="filtrar" data-campo="busca" aria-label="Buscar tarefa">
        <select data-acao="filtrar" data-campo="etiqueta" aria-label="Etiqueta">${opcoes(etiquetas.map((e) => [e, `#${e}`]), filtro.etiqueta, "Todas as etiquetas")}</select>
        <select data-acao="filtrar" data-campo="escopo" aria-label="Tipo">${opcoes([["pessoal", "Pessoal"], ["profissional", "Profissional"]], filtro.escopo, "Pessoal e profissional")}</select>
        <div class="alternador" role="group" aria-label="Modo">
          <button type="button" data-acao="modo" data-modo="lista" aria-pressed="${filtro.modo === "lista"}">Lista</button>
          <button type="button" data-acao="modo" data-modo="quadro" aria-pressed="${filtro.modo === "quadro"}">Quadro</button>
        </div>
      </div>`;
    let corpo;
    if (filtro.modo === "quadro") {
      const avulsas = todas.filter((t) => !t.recorrencia);
      corpo = `<div class="quadro">${COLUNAS.map(
        ([id, nome]) => `
        <section class="coluna" aria-label="${nome}">
          <h2>${nome} <span class="conta">${avulsas.filter((t) => estadoTarefa(t) === id).length}</span></h2>
          <ul class="lista">${avulsas.filter((t) => estadoTarefa(t) === id).sort(ordenar).map((t) => `${comp.linhaTarefa(t, dia).replace("</li>", `<div class="mover">${COLUNAS.filter(([c]) => c !== id).map(([c, n]) => `<button type="button" data-acao="mover-tarefa" data-id="${t.id}" data-para="${c}">→ ${n}</button>`).join("")}</div></li>`)}`).join("") || `<li class="vazio">Nada aqui.</li>`}</ul>
        </section>`,
      ).join("")}</div>`;
    } else {
      const abertas = todas.filter((t) => !t.recorrencia && !t.feita).sort(ordenar);
      const grupos = [
        ["Atrasadas", abertas.filter((t) => atrasada(t, dia))],
        ["Hoje", abertas.filter((t) => t.data === dia)],
        ["Próximas", abertas.filter((t) => t.data && t.data > dia)],
        ["Sem data", abertas.filter((t) => !t.data)],
        ["Repetem", todas.filter((t) => t.recorrencia)],
        ["Concluídas", todas.filter((t) => !t.recorrencia && t.feita).sort((a, b) => (b.feitaEm ?? "").localeCompare(a.feitaEm ?? "")).slice(0, 30)],
      ];
      corpo = grupos.map(([nome, lista]) => (lista.length ? secao(`${nome} <span class="conta">${lista.length}</span>`, comp.listaTarefas(lista, dia)) : "")).join("") || vazio("Nenhuma tarefa. Comece pelo botão Nova tarefa.");
    }
    return `
      ${cabeca("Tarefas", "", botao("Nova tarefa", "tarefa-nova"))}
      <form data-form="rapida" class="adicionar"><input name="titulo" placeholder="Adicionar sem data (Enter)" maxlength="200" required aria-label="Nova tarefa"><button class="botao">Adicionar</button></form>
      ${filtros}
      ${corpo}`;
  },
  acoes: {
    ...comp.acoes,
    filtrar: (ctx, d, el) => {
      ctx.cache.tarefas[d.campo] = el.value;
      ctx.redesenhar();
      if (d.campo === "busca") document.querySelector('[data-campo="busca"]')?.focus();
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
  forms: {
    ...comp.forms,
    rapida: (ctx, f) => ctx.criar("tarefas", { titulo: f.titulo, feita: false }),
  },
};
