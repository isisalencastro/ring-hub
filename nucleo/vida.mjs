// Tarefas, agenda e hábitos: o que acontece em cada dia.
import { CORES } from "./esquemas.mjs";
import { deData, somarDias } from "./datas.mjs";

export const PRIORIDADES = [
  ["alta", "Alta"],
  ["media", "Média"],
  ["baixa", "Baixa"],
];
export const pesoPrioridade = (p) => (p === "alta" ? 0 : p === "baixa" ? 2 : 1);
export const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** A regra de recorrência vale no dia, começando em `inicio`? Sem regra, só no próprio dia. */
export function ocorreEm(rec, inicio, dia) {
  if (!rec) return inicio === dia;
  if (inicio && dia < inicio) return false;
  const d = deData(dia);
  if (rec.tipo === "diaria") return true;
  if (rec.tipo === "semanal") return rec.dias.includes(d.getDay());
  // Mensal no dia 31 cai no último dia dos meses mais curtos.
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDate() === Math.min(rec.dia ?? 1, ultimo);
}

export function descreverRecorrencia(rec) {
  if (!rec) return "";
  if (rec.tipo === "diaria") return "todo dia";
  if (rec.tipo === "mensal") return `todo dia ${rec.dia ?? 1}`;
  if (rec.dias.length === 5 && [1, 2, 3, 4, 5].every((d) => rec.dias.includes(d))) return "dias úteis";
  return rec.dias.map((d) => DIAS_CURTOS[d]).join(", ");
}

export const tarefaFeitaEm = (t, dia) => (t.recorrencia ? t.feitasEm.includes(dia) : t.feita);

/** Os campos que mudam ao marcar ou desmarcar. Em tarefa recorrente, só aquele dia. */
export function alternarTarefa(t, dia) {
  if (t.recorrencia) {
    const s = new Set(t.feitasEm);
    s.has(dia) ? s.delete(dia) : s.add(dia);
    return { feitasEm: [...s].sort() };
  }
  return t.feita ? { feita: false, feitaEm: null } : { feita: true, feitaEm: dia, andamento: null };
}

export const estadoTarefa = (t) => (t.feita ? "feito" : t.andamento ? "andamento" : "afazer");

/** Tarefas do dia: as datadas nele, as recorrentes que caem nele e, se for hoje, as atrasadas não feitas. */
export function tarefasDoDia(tarefas, dia, hoje) {
  return tarefas
    .filter((t) => {
      if (t.recorrencia) return ocorreEm(t.recorrencia, t.data, dia);
      if (t.data === dia) return true;
      return dia === hoje && t.data && t.data < hoje && !t.feita;
    })
    .sort((a, b) => (a.hora ?? "99").localeCompare(b.hora ?? "99") || pesoPrioridade(a.prioridade) - pesoPrioridade(b.prioridade));
}

export const atrasada = (t, hoje) => !t.recorrencia && !t.feita && t.data && t.data < hoje;

export function eventosDoDia(eventos, dia) {
  return eventos
    .filter((e) => ocorreEm(e.recorrencia, e.data, dia) && !e.excecoes.includes(dia))
    .sort((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
}

export const etiquetasDe = (tarefas) => [...new Set(tarefas.flatMap((t) => t.etiquetas))].sort((a, b) => a.localeCompare(b, "pt-BR"));

// ---------- hábitos ----------

export const valeNoDia = (h, dia) => h.dias.length === 0 || h.dias.includes(deData(dia).getDay());

/** O tom do hábito: o escolhido ou um fixo pelo título. */
export function corPeloTitulo(titulo) {
  let n = 0;
  for (const c of titulo) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[n % CORES.length];
}

/** Dias seguidos cumpridos até o dia. Dias em que não vale não quebram; o próprio dia ainda em aberto também não. */
export function sequencia(h, dia) {
  const feitos = new Set(h.feitosEm);
  let n = 0;
  let d = dia;
  for (let i = 0; i < 3660; i++, d = somarDias(d, -1)) {
    if (!valeNoDia(h, d)) continue;
    if (feitos.has(d)) n++;
    else if (d !== dia) break;
  }
  return n;
}

export function maiorSequencia(h) {
  if (!h.feitosEm.length) return 0;
  const feitos = new Set(h.feitosEm);
  const ordem = [...h.feitosEm].sort();
  let melhor = 0;
  let atual = 0;
  for (let d = ordem[0]; d <= ordem.at(-1); d = somarDias(d, 1)) {
    if (!valeNoDia(h, d)) continue;
    if (feitos.has(d)) melhor = Math.max(melhor, ++atual);
    else atual = 0;
  }
  return melhor;
}

export function alternarHabito(h, dia) {
  const s = new Set(h.feitosEm);
  s.has(dia) ? s.delete(dia) : s.add(dia);
  return { feitosEm: [...s].sort() };
}

/** Fração cumprida nos últimos `dias` dias (só os dias em que vale). */
export function taxa(h, dia, dias = 30) {
  let vale = 0;
  let ok = 0;
  for (let i = 0; i < dias; i++) {
    const d = somarDias(dia, -i);
    if (!valeNoDia(h, d)) continue;
    vale++;
    if (h.feitosEm.includes(d)) ok++;
  }
  return vale ? ok / vale : 0;
}

/** Lembretes que tocam agora (hora "HH:MM" do dia da semana). */
export const lembretesDaHora = (lembretes, diaSemana, hora) =>
  lembretes.filter((l) => l.ativa && l.hora === hora && (l.dias.length === 0 || l.dias.includes(diaSemana)));
