// Metas medidas pelo que já acontece no hub, marcos, conquistas e o mapa de calor.
import { inicioDoPeriodo } from "./datas.mjs";
import { maiorSequencia } from "./vida.mjs";

export const PILARES_SUGERIDOS = [
  ["Saúde", "verde"],
  ["Carreira", "azul"],
  ["Estudos", "lilas"],
  ["Finanças", "menta"],
  ["Relações", "coral"],
  ["Lazer", "ambar"],
  ["Casa", "ceu"],
  ["Propósito", "rosa"],
];

export const TIPOS_MEDIDA = [
  ["manual", "Eu atualizo o número"],
  ["habito", "Vezes que fiz um hábito"],
  ["estudo", "Minutos de estudo"],
  ["tarefas", "Tarefas concluídas com uma etiqueta"],
  ["economia", "Dinheiro que sobrou (R$)"],
  ["treinos", "Treinos feitos"],
];
export const PERIODOS = [
  ["semana", "por semana"],
  ["mes", "por mês"],
  ["ano", "por ano"],
  ["total", "no total"],
];

/** Progresso da meta a partir do estado do hub. Economia em centavos. */
export function progresso(meta, e, dia) {
  const m = meta.medida;
  if (m.tipo === "manual") return conta(m.atual ?? 0, m.alvo, m.unidade ?? "");
  const desde = inicioDoPeriodo(m.periodo ?? "total", dia);
  const no = (d) => d && d >= desde && d <= dia;
  if (m.tipo === "habito") {
    const h = e.habitos.find((x) => x.id === m.habito);
    return conta(h ? h.feitosEm.filter(no).length : 0, m.alvo, "vezes");
  }
  if (m.tipo === "estudo") return conta(e.sessoes.filter((s) => (!m.materia || s.materia === m.materia) && no(s.data)).reduce((a, s) => a + s.minutos, 0), m.alvo, "min");
  if (m.tipo === "economia") {
    const sobra = e.lancamentos.filter((l) => no(l.data)).reduce((s, l) => s + (l.tipo === "entrada" ? l.valor : -l.valor), 0);
    return conta(Math.max(0, sobra), m.alvo, "R$");
  }
  if (m.tipo === "treinos") return conta(e.treinos.filter((t) => no(t.data)).length, m.alvo, "treinos");
  const feitas = e.tarefas.filter((t) => t.etiquetas.includes(m.etiqueta) && (t.recorrencia ? t.feitasEm.some(no) : t.feita && no(t.feitaEm)));
  return conta(feitas.length, m.alvo, "tarefas");
}
const conta = (atual, alvo, unidade) => ({ atual, alvo, unidade, fracao: alvo > 0 ? Math.min(1, atual / alvo) : 0 });

/** Atividade por dia para o mapa de calor: tarefas, hábitos, foco (1 a cada 25 min), revisões, treinos e estudo. */
export function atividadePorDia(e) {
  const m = new Map();
  const somar = (d, n = 1) => d && m.set(d, (m.get(d) ?? 0) + n);
  for (const t of e.tarefas) t.recorrencia ? t.feitasEm.forEach((d) => somar(d)) : t.feita && somar(t.feitaEm);
  for (const h of e.habitos) h.feitosEm.forEach((d) => somar(d));
  for (const f of e.focos) somar(f.data, Math.max(1, Math.round(f.minutos / 25)));
  for (const r of e.revisoes) somar(r.data);
  for (const t of e.treinos) somar(t.data, 2);
  for (const s of e.sessoes) somar(s.data, Math.max(1, Math.round(s.minutos / 30)));
  return m;
}

export function totais(e, diasDiario = 0) {
  return {
    tarefasFeitas: e.tarefas.reduce((n, t) => n + (t.recorrencia ? t.feitasEm.length : t.feita ? 1 : 0), 0),
    minutosFoco: e.focos.reduce((n, f) => n + f.minutos, 0),
    minutosEstudo: e.sessoes.reduce((n, s) => n + s.minutos, 0),
    maiorSequencia: Math.max(0, ...e.habitos.map(maiorSequencia)),
    diasHumor: new Set(e.humor.map((h) => h.data)).size,
    revisoes: e.revisoes.length,
    materias: e.materias.length,
    metasConcluidas: e.metas.filter((m) => m.concluidaEm).length,
    treinos: e.treinos.length,
    diasDiario,
    notas: 0,
  };
}

export function conquistas(t) {
  const c = (titulo, descricao, feita) => ({ titulo, descricao, feita });
  return [
    c("Primeiro passo", "Concluir a primeira tarefa", t.tarefasFeitas >= 1),
    c("Ritmo", "Concluir 50 tarefas", t.tarefasFeitas >= 50),
    c("Máquina", "Concluir 250 tarefas", t.tarefasFeitas >= 250),
    c("Primeiro foco", "Fechar um pomodoro inteiro", t.minutosFoco >= 25),
    c("Dez horas de foco", "Somar 10 horas de foco", t.minutosFoco >= 600),
    c("Cem horas de foco", "Somar 100 horas de foco", t.minutosFoco >= 6000),
    c("Uma semana firme", "Manter um hábito por 7 dias seguidos", t.maiorSequencia >= 7),
    c("Hábito formado", "Manter um hábito por 30 dias seguidos", t.maiorSequencia >= 30),
    c("Autoconhecimento", "Registrar o humor em 7 dias", t.diasHumor >= 7),
    c("Diário em dia", "Escrever o diário em 7 dias", t.diasDiario >= 7),
    c("Memória ativa", "Revisar o primeiro cartão", t.revisoes >= 1),
    c("Memória de elefante", "Fazer 500 revisões", t.revisoes >= 500),
    c("Trilha aberta", "Criar a primeira matéria", t.materias >= 1),
    c("Estudante", "Somar 20 horas de estudo", t.minutosEstudo >= 1200),
    c("Base de conhecimento", "Escrever 25 notas na KnowledgeBase", t.notas >= 25),
    c("Corpo em movimento", "Registrar 20 treinos", t.treinos >= 20),
    c("Meta cumprida", "Concluir a primeira meta", t.metasConcluidas >= 1),
  ];
}
