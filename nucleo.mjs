// As regras do hub, sem rede e sem disco: o servidor e os testes usam as mesmas funções.
// Datas são texto "AAAA-MM-DD" no fuso de quem roda o servidor; dinheiro é inteiro em centavos.

export const CORES_HABITO = ["azul", "lilas", "rosa", "coral", "ambar", "verde", "menta", "ceu"];

export const estadoVazio = () => ({ tarefas: [], habitos: [], lancamentos: [] });

const dois = (n) => String(n).padStart(2, "0");
export const paraData = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const deData = (t) => {
  const [a, m, d] = t.split("-").map(Number);
  return new Date(a, m - 1, d);
};
export const somarDias = (dia, n) => {
  const d = deData(dia);
  return paraData(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
export const hoje = () => paraData(new Date());

const ehData = (t) => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) && paraData(deData(t)) === t;

/** Os `n` dias até o dia, do mais antigo ao dia. */
export const ultimosDias = (dia, n = 7) => Array.from({ length: n }, (_, i) => somarDias(dia, i - n + 1));

/** O tom do hábito: o escolhido ou um fixo pelo título, para dois hábitos sem cor não ficarem iguais. */
export function corDoHabito(h) {
  if (CORES_HABITO.includes(h.cor)) return h.cor;
  let n = 0;
  for (const c of h.titulo) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_HABITO[n % CORES_HABITO.length];
}

/** Dias seguidos cumpridos até hoje. Hoje ainda não feito não quebra a sequência. */
export function sequencia(h, dia) {
  const feitos = new Set(h.feitosEm);
  let n = 0;
  for (let d = dia; n < 3660; d = somarDias(d, -1)) {
    if (feitos.has(d)) n++;
    else if (d !== dia) break;
  }
  return n;
}

/** "12,50", "1.234,5", "R$ 3" ou "7.5" viram centavos. Devolve null se não for um valor positivo escrito certo. */
export function paraCentavos(texto) {
  const t = String(texto ?? "").trim().replace(/^R\$\s*/i, "");
  // Vírgula ou ponto seguido de 1 ou 2 dígitos no fim é o decimal; os outros são separador de milhar.
  const m = t.match(/^([\d.,]*?)(?:[.,](\d{1,2}))?$/);
  if (!t || !m) return null;
  const inteiro = m[1].replace(/[.,]/g, "") || "0";
  const v = Number(inteiro) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(v) ? v : null;
}

/** Entradas, saídas e saldo do mês ("AAAA-MM"). */
export function resumoDoMes(lancamentos, mes) {
  let entradas = 0;
  let saidas = 0;
  for (const l of lancamentos) {
    if (!l.dia.startsWith(mes)) continue;
    if (l.tipo === "entrada") entradas += l.valor;
    else saidas += l.valor;
  }
  return { entradas, saidas, saldo: entradas - saidas };
}

export class ErroAcao extends Error {}

const texto = (v, nome, max = 200) => {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t) throw new ErroAcao(`${nome} vazio`);
  if (t.length > max) throw new ErroAcao(`${nome} longo demais`);
  return t;
};
const dataOuNada = (v) => {
  if (v == null || v === "") return null;
  if (!ehData(v)) throw new ErroAcao("data inválida");
  return v;
};
const achar = (lista, id) => {
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) throw new ErroAcao("item não encontrado");
  return i;
};
const novoId = () => crypto.randomUUID();

/**
 * Aplica uma ação vinda de um aparelho e devolve o estado novo (o antigo não muda).
 * Tudo que chega da rede passa por aqui; o que não for válido vira ErroAcao.
 */
export function aplicar(estado, acao, dia = hoje()) {
  const e = structuredClone(estado);
  const a = acao ?? {};
  switch (a.tipo) {
    case "tarefa.criar":
      e.tarefas.push({ id: novoId(), titulo: texto(a.titulo, "título"), dia: dataOuNada(a.dia), feita: false });
      break;
    case "tarefa.alternar": {
      const t = e.tarefas[achar(e.tarefas, a.id)];
      t.feita = !t.feita;
      break;
    }
    case "tarefa.apagar":
      e.tarefas.splice(achar(e.tarefas, a.id), 1);
      break;
    case "habito.criar": {
      const h = { id: novoId(), titulo: texto(a.titulo, "título", 60), icone: "", cor: "", feitosEm: [] };
      h.icone = typeof a.icone === "string" ? [...a.icone.trim()].slice(0, 2).join("") : "";
      h.cor = corDoHabito({ titulo: h.titulo, cor: a.cor });
      e.habitos.push(h);
      break;
    }
    case "habito.marcar": {
      const h = e.habitos[achar(e.habitos, a.id)];
      const d = dataOuNada(a.dia) ?? dia;
      if (d > dia) throw new ErroAcao("não dá para marcar o futuro");
      const s = new Set(h.feitosEm);
      if (s.has(d)) s.delete(d);
      else s.add(d);
      h.feitosEm = [...s].sort();
      break;
    }
    case "habito.apagar":
      e.habitos.splice(achar(e.habitos, a.id), 1);
      break;
    case "lancamento.criar": {
      const valor = paraCentavos(a.valor);
      if (valor == null || valor <= 0) throw new ErroAcao("valor inválido");
      if (a.sentido !== "entrada" && a.sentido !== "saida") throw new ErroAcao("tipo inválido");
      e.lancamentos.push({ id: novoId(), descricao: texto(a.descricao, "descrição", 80), valor, tipo: a.sentido, dia: dataOuNada(a.dia) ?? dia });
      break;
    }
    case "lancamento.apagar":
      e.lancamentos.splice(achar(e.lancamentos, a.id), 1);
      break;
    default:
      throw new ErroAcao("ação desconhecida");
  }
  return e;
}
