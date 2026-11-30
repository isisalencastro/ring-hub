// Busca em tudo: tarefas, agenda, matérias, cartões, metas, marcos, lançamentos e o texto das notas.
import { dinheiro } from "/nucleo/financas.mjs";
import { esc, cabeca, secao, vazio, diaCurto } from "../ui.js";

let ultima = { q: "", notas: [] };

export const tela = {
  id: "busca",
  nome: "Buscar",
  render(ctx) {
    const q = ultima.q;
    const t = q.toLowerCase();
    const tem = (...campos) => campos.some((c) => String(c ?? "").toLowerCase().includes(t));
    const e = ctx.estado;
    const grupos = q
      ? [
          ["Tarefas", e.tarefas.filter((x) => tem(x.titulo, x.nota, x.etiquetas.join(" "))).map((x) => [`#tarefas`, x.titulo, x.data ? diaCurto(x.data) : ""])],
          ["Agenda", e.eventos.filter((x) => tem(x.titulo, x.local, x.nota)).map((x) => [`#agenda`, x.titulo, diaCurto(x.data)])],
          ["Matérias", e.materias.filter((x) => tem(x.titulo)).map((x) => [`#estudos/materia/${x.id}`, x.titulo, ""])],
          ["Cartões", e.cartoes.filter((x) => tem(x.frente, x.verso)).map((x) => [`#estudos/materia/${x.materia}/cartoes`, x.frente, ""])],
          ["Metas", e.metas.filter((x) => tem(x.titulo)).map((x) => [`#metas`, x.titulo, ""])],
          ["Marcos", e.marcos.filter((x) => tem(x.titulo, x.nota)).map((x) => [`#marcos`, x.titulo, diaCurto(x.data)])],
          ["Lançamentos", e.lancamentos.filter((x) => tem(x.descricao, x.categoria)).map((x) => [`#financas`, x.descricao, `${diaCurto(x.data)} · ${dinheiro(x.valor)}`])],
          ["Notas", ultima.notas.map((n) => [`#kb/${encodeURIComponent(n.caminho)}`, n.titulo, n.trecho])],
        ].filter(([, l]) => l.length)
      : [];
    return `
      ${cabeca("Buscar")}
      <form data-form="buscar" class="adicionar"><input type="search" name="q" value="${esc(q)}" placeholder="Buscar em tudo" aria-label="Buscar em tudo" autofocus><button class="botao">Buscar</button></form>
      ${q ? (grupos.length ? grupos.map(([nome, lista]) => secao(`${nome} <span class="conta">${lista.length}</span>`, `<ul class="lista resultados">${lista.slice(0, 30).map(([href, titulo, meta]) => `<li><a href="${href}"><b>${esc(titulo)}</b>${meta ? `<small>${esc(meta)}</small>` : ""}</a></li>`).join("")}</ul>`)).join("") : vazio(`Nada encontrado para “${esc(q)}”.`)) : ""}`;
  },
  forms: {
    buscar: async (ctx, f) => {
      const q = String(f.q ?? "").trim();
      ultima = { q, notas: q.length >= 2 ? await ctx.pedir(`/api/kb/busca?q=${encodeURIComponent(q)}`).catch(() => []) : [] };
      ctx.redesenhar();
      return false;
    },
  },
};
