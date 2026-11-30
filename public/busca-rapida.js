// Busca rápida (Ctrl K), como a da RING: áreas, tarefas, agenda, matérias, metas e o texto das notas, num lugar só.
// Setas escolhem, Enter abre, Esc fecha.
import { esc } from "./ui.js";
import { ico, ICONES } from "./icones.js";

let resultados = [];
let escolhido = 0;
let pedidoNotas = 0;

function local(ctx, q) {
  const t = q.toLowerCase();
  const tem = (...c) => c.some((x) => String(x ?? "").toLowerCase().includes(t));
  const e = ctx.estado;
  const areas = Object.values(ctx.telas())
    .filter((x) => x.id !== "mais" && (x.id !== "celular" || ctx.dono) && (!t || tem(x.nome)))
    .map((x) => ({ href: `#${x.id}`, titulo: x.nome, tipo: "área", icone: ICONES[x.id] }));
  if (!t) return areas;
  return [
    ...areas,
    ...e.tarefas.filter((x) => tem(x.titulo, x.etiquetas.join(" "))).map((x) => ({ href: "#tarefas", titulo: x.titulo, tipo: "tarefa", icone: "list-checks" })),
    ...e.eventos.filter((x) => tem(x.titulo, x.local)).map((x) => ({ href: "#agenda", titulo: x.titulo, tipo: "agenda", icone: "calendar-days" })),
    ...e.materias.filter((x) => tem(x.titulo)).map((x) => ({ href: `#estudos/materia/${x.id}`, titulo: x.titulo, tipo: "matéria", icone: "book-open" })),
    ...e.cartoes.filter((x) => tem(x.frente)).map((x) => ({ href: `#estudos/materia/${x.materia}/cartoes`, titulo: x.frente, tipo: "cartão", icone: "layers" })),
    ...e.metas.filter((x) => tem(x.titulo)).map((x) => ({ href: "#metas", titulo: x.titulo, tipo: "meta", icone: "target" })),
    ...e.lancamentos.filter((x) => tem(x.descricao)).map((x) => ({ href: "#financas/lancamentos", titulo: x.descricao, tipo: "dinheiro", icone: "wallet" })),
  ].slice(0, 40);
}

function desenharLista() {
  const ul = document.querySelector("#busca-rapida .busca-lista");
  if (!ul) return;
  ul.innerHTML = resultados.length
    ? resultados.map((r, i) => `<li><a href="${esc(r.href)}" role="option" aria-selected="${i === escolhido}" data-i="${i}">${ico(r.icone, 16)}<span>${esc(r.titulo)}</span><small>${esc(r.tipo)}</small></a></li>`).join("")
    : `<li class="vazio" style="padding:12px">Nada encontrado.</li>`;
  ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
}

async function procurar(ctx, q) {
  resultados = local(ctx, q);
  escolhido = 0;
  desenharLista();
  if (q.trim().length < 2) return;
  const meu = ++pedidoNotas;
  const notas = await ctx.pedir(`/api/kb/busca?q=${encodeURIComponent(q.trim())}`).catch(() => []);
  if (meu !== pedidoNotas) return;
  resultados = [...resultados, ...notas.slice(0, 15).map((n) => ({ href: `#kb/${encodeURIComponent(n.caminho)}`, titulo: n.titulo, tipo: "nota", icone: "file-text" }))];
  desenharLista();
}

export function abrir(ctx) {
  const d = document.getElementById("busca-rapida");
  d.innerHTML = `<div class="busca-campo">${ico("search", 18)}<input type="search" placeholder="Buscar em tudo" aria-label="Buscar em tudo" autocomplete="off"><kbd class="etiqueta">Esc</kbd></div><ul class="busca-lista" role="listbox"></ul>`;
  if (!d.open) d.showModal();
  const campo = d.querySelector("input");
  let t;
  campo.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(() => procurar(ctx, campo.value), 120);
  });
  campo.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      escolhido = Math.max(0, Math.min(resultados.length - 1, escolhido + (ev.key === "ArrowDown" ? 1 : -1)));
      desenharLista();
    } else if (ev.key === "Enter" && resultados[escolhido]) {
      ev.preventDefault();
      d.close();
      location.hash = resultados[escolhido].href;
    }
  });
  d.onclick = (ev) => {
    if (ev.target === d || ev.target.closest(".busca-lista a")) d.close();
  };
  procurar(ctx, "");
  campo.focus();
}
