// Estudos: revisão espaçada dos cartões, provas, minutos e o quadro de tópicos.
import { diasAte, somarDias } from "./datas.mjs";

export const COLUNAS = [
  ["estudar", "A estudar"],
  ["estudando", "Estudando"],
  ["revisar", "Revisar"],
  ["dominado", "Dominado"],
];
export const RESPOSTAS = [
  [0, "Errei"],
  [1, "Difícil"],
  [2, "Bom"],
  [3, "Fácil"],
];

export const revisaoNova = (dia) => ({ repeticoes: 0, intervalo: 0, facilidade: 2.5, proxima: dia });

/** Próxima revisão (SM-2 simplificado). Errar recomeça amanhã; fácil espaça mais; difícil espaça menos. */
export function responder(r, resposta, dia) {
  if (resposta === 0) return { repeticoes: 0, intervalo: 1, facilidade: Math.max(1.3, r.facilidade - 0.2), proxima: somarDias(dia, 1), ultima: dia };
  const repeticoes = r.repeticoes + 1;
  const facilidade = Math.min(3, Math.max(1.3, r.facilidade + (resposta === 1 ? -0.15 : resposta === 3 ? 0.15 : 0)));
  let intervalo;
  if (repeticoes === 1) intervalo = resposta === 3 ? 3 : 1;
  else if (repeticoes === 2) intervalo = resposta === 1 ? 3 : resposta === 3 ? 8 : 6;
  else intervalo = Math.max(r.intervalo + 1, Math.round(r.intervalo * facilidade * (resposta === 1 ? 0.8 : resposta === 3 ? 1.3 : 1)));
  return { repeticoes, intervalo, facilidade: Math.round(facilidade * 100) / 100, proxima: somarDias(dia, intervalo), ultima: dia };
}

export const cartoesParaHoje = (cartoes, dia, materia) =>
  cartoes.filter((c) => c.revisao.proxima <= dia && (!materia || c.materia === materia)).sort((a, b) => a.revisao.proxima.localeCompare(b.revisao.proxima));

/** Próximas provas (de hoje em diante), da mais perto para a mais longe. */
export const proximasProvas = (materias, dia) =>
  materias
    .filter((m) => !m.arquivada)
    .flatMap((m) => m.provas.filter((p) => p.data >= dia).map((p) => ({ ...p, materia: m, faltam: diasAte(p.data, dia) })))
    .sort((a, b) => a.data.localeCompare(b.data));

/** Minutos de estudo por matéria nos últimos `dias` dias. */
export function minutosPorMateria(sessoes, dia, dias = 7) {
  const desde = somarDias(dia, -(dias - 1));
  const m = new Map();
  for (const s of sessoes) if (s.data >= desde && s.data <= dia) m.set(s.materia, (m.get(s.materia) ?? 0) + s.minutos);
  return m;
}

/** "1 h 25 min", "40 min". */
export const formatarMinutos = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

/** A pasta da matéria na KnowledgeBase. Barra e caracteres proibidos em nome de arquivo viram espaço. */
export const pastaDaMateria = (titulo) => `Estudos/${titulo.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim()}`;
