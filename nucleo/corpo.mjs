// Treinos e calorias.
import { segundaDe, somarDias } from "./datas.mjs";

export const TIPOS_TREINO = [
  ["musculacao", "Musculação"],
  ["cardio", "Cardio"],
  ["luta", "Luta"],
  ["esporte", "Esporte"],
  ["mobilidade", "Mobilidade"],
  ["outro", "Outro"],
];
export const nomeDoTreino = (t) => TIPOS_TREINO.find(([id]) => id === t)?.[1] ?? "Treino";

export const volume = (t) => t.exercicios.reduce((v, e) => v + e.series.reduce((s, x) => s + x.reps * x.kg, 0), 0);
/** 1RM estimado (Epley). */
export const umaRM = (s) => (s.reps <= 1 ? s.kg : Math.round(s.kg * (1 + s.reps / 30) * 10) / 10);

/** Melhor 1RM de cada exercício, com a data. */
export function recordes(treinos) {
  const m = new Map();
  for (const t of treinos)
    for (const e of t.exercicios)
      for (const s of e.series) {
        const chave = e.nome.trim().toLowerCase();
        const v = umaRM(s);
        if (v > (m.get(chave)?.umRM ?? 0)) m.set(chave, { nome: e.nome, umRM: v, data: t.data, serie: s });
      }
  return [...m.values()].sort((a, b) => b.umRM - a.umRM);
}

/** "12x40, 10x45" vira séries; "3x12 40" vira 3 séries de 12 com 40 kg. */
export function lerSeries(texto) {
  const t = texto.trim().replace(/kg/gi, "");
  const repetida = t.match(/^(\d+)\s*x\s*(\d+)\s+(\d+(?:[.,]\d+)?)$/i);
  if (repetida) return Array.from({ length: Number(repetida[1]) }, () => ({ reps: Number(repetida[2]), kg: Number(repetida[3].replace(",", ".")) }));
  return t
    .split(/;|,\s+|,(?=\d+\s*x)/i)
    .map((p) => p.trim().match(/^(\d+)\s*x\s*(\d+(?:[.,]\d+)?)$/i))
    .filter(Boolean)
    .map((m) => ({ reps: Number(m[1]), kg: Number(m[2].replace(",", ".")) }));
}
export const escreverSeries = (series) => series.map((s) => `${s.reps}x${s.kg}`).join(", ");

export function resumoDaSemana(treinos, dia, meta) {
  const inicio = segundaDe(dia);
  const fim = somarDias(inicio, 6);
  const daSemana = treinos.filter((t) => t.data >= inicio && t.data <= fim);
  return { feitos: daSemana.length, meta, minutos: daSemana.reduce((s, t) => s + t.minutos, 0), treinos: daSemana };
}

/** O treino mais recente parecido (mesmo tipo e título), para repetir as séries. */
export const ultimoParecido = (treinos, tipo, titulo) =>
  [...treinos].sort((a, b) => b.data.localeCompare(a.data)).find((t) => t.tipo === tipo && (!titulo || (t.titulo ?? "").toLowerCase() === titulo.toLowerCase()));

// ---------- calorias ----------

export const TIPOS_REFEICAO = [
  ["cafe", "Café da manhã"],
  ["almoco", "Almoço"],
  ["lanche", "Lanche"],
  ["jantar", "Jantar"],
  ["ceia", "Ceia"],
];
export const nomeDaRefeicao = (t) => TIPOS_REFEICAO.find(([id]) => id === t)?.[1] ?? "Refeição";

export function tipoPelaHora(hora) {
  const h = Number(hora.slice(0, 2));
  return h < 10 ? "cafe" : h < 15 ? "almoco" : h < 18 ? "lanche" : h < 22 ? "jantar" : "ceia";
}

export const somarItens = (itens) =>
  itens.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, proteina: t.proteina + i.proteina, carboidrato: t.carboidrato + i.carboidrato, gordura: t.gordura + i.gordura }),
    { kcal: 0, proteina: 0, carboidrato: 0, gordura: 0 },
  );

/** Muda a porção e recalcula tudo na mesma proporção. */
export function mudarGramas(item, gramas) {
  const f = item.gramas > 0 ? gramas / item.gramas : 0;
  const r = (v) => Math.round(v * f * 10) / 10;
  return { ...item, gramas, kcal: Math.round(item.kcal * f), proteina: r(item.proteina), carboidrato: r(item.carboidrato), gordura: r(item.gordura) };
}

/** Metas do dia: as escritas valem; o resto sai de 25% proteína, 50% carboidrato e 25% gordura das kcal. */
export function metasDoDia(config) {
  const kcal = config.metaKcal ?? 2000;
  return {
    kcal,
    proteina: config.metaProteina ?? Math.round((kcal * 0.25) / 4),
    carboidrato: config.metaCarboidrato ?? Math.round((kcal * 0.5) / 4),
    gordura: config.metaGordura ?? Math.round((kcal * 0.25) / 9),
  };
}

/** Lê a resposta da IA (JSON com "itens"), tolerando texto em volta. */
export function lerAnalise(texto) {
  const m = texto.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (!m) return [];
  let dados;
  try {
    dados = JSON.parse(m[0]);
  } catch {
    return [];
  }
  const lista = Array.isArray(dados) ? dados : dados.itens ?? [];
  const n = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  return lista
    .filter((i) => i && typeof i.nome === "string" && i.nome.trim())
    .slice(0, 20)
    .map((i) => ({ nome: i.nome.trim().slice(0, 80), gramas: n(i.gramas), kcal: Math.round(n(i.kcal)), proteina: n(i.proteina), carboidrato: n(i.carboidrato), gordura: n(i.gordura) }));
}
