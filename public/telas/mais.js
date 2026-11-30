// "Mais" no celular: todas as áreas numa grade.
import { cabeca, ico } from "../ui.js";
import { ICONES } from "../icones.js";

const AREAS = [
  ["hoje", "Hoje"],
  ["tarefas", "Tarefas"],
  ["agenda", "Agenda"],
  ["estudos", "Estudos"],
  ["kb", "KnowledgeBase"],
  ["diario", "Diário"],
  ["metas", "Metas"],
  ["financas", "Finanças"],
  ["bemestar", "Bem-estar"],
  ["treinos", "Treinos"],
  ["calorias", "Calorias"],
  ["marcos", "Marcos"],
  ["agentes", "Agentes"],
  ["ringo", "Ringo (IA)"],
  ["busca", "Buscar"],
  ["ajustes", "Ajustes"],
];

export const tela = {
  id: "mais",
  nome: "Mais",
  render(ctx) {
    const areas = ctx.dono ? [...AREAS, ["celular", "Celular"]] : AREAS;
    return `${cabeca("Mais")}<ul class="grade-areas">${areas.map(([id, nome]) => `<li><a href="#${id}"><span>${ico(ICONES[id], 20)}</span>${nome}</a></li>`).join("")}</ul>`;
  },
};
