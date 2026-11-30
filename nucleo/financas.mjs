// Dinheiro em centavos (inteiro). Lançamentos são o que aconteceu; contas fixas são o que se repete todo mês e
// entram como previsto até serem pagas (um lançamento com `conta` tira a fixa do previsto daquele mês).
import { diasDoMes, mesDe, somarMeses } from "./datas.mjs";

export const CATEGORIAS = ["Casa", "Alimentação", "Transporte", "Saúde", "Estudos", "Lazer", "Assinaturas", "Trabalho", "Dívidas", "Outro"];

const PALAVRAS = [
  [/mercado|feira|padaria|a[cç]ougue|ifood|lanche|restaurante|caf[eé]|almo[cç]o|janta|pizza/i, "Alimentação"],
  [/uber|\b99\b|[oô]nibus|gasolina|combust[ií]vel|estacionamento|passagem|metr[oô]/i, "Transporte"],
  [/farm[aá]cia|rem[eé]dio|m[eé]dic|dentista|terapia|academia|consulta|plano de sa[uú]de/i, "Saúde"],
  [/aluguel|\bluz\b|\b[aá]gua\b|internet|\bg[aá]s\b|condom[ií]nio/i, "Casa"],
  [/curso|livro|faculdade|mensalidade|udemy|alura/i, "Estudos"],
  [/netflix|spotify|prime|disney|youtube|assinatura|icloud|github|chatgpt|claude/i, "Assinaturas"],
  [/cinema|show|bar\b|viagem|jogo|steam/i, "Lazer"],
  [/sal[aá]rio|freela|cliente|pagamento/i, "Trabalho"],
];
export const categoriaSugerida = (texto) => PALAVRAS.find(([re]) => re.test(texto))?.[1] ?? "Outro";

/** "12,50", "1.234,5", "R$ 3" ou "7.5" viram centavos. null se não for um valor positivo escrito certo. */
export function paraCentavos(texto) {
  const t = String(texto ?? "").trim().replace(/^R\$\s*/i, "");
  // Vírgula ou ponto seguido de 1 ou 2 dígitos no fim é o decimal; os outros são separador de milhar.
  const m = t.match(/^([\d.,]*?)(?:[.,](\d{1,2}))?$/);
  if (!t || !m) return null;
  const inteiro = m[1].replace(/[.,]/g, "") || "0";
  const v = Number(inteiro) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(v) ? v : null;
}

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const dinheiro = (centavos) => reais.format(centavos / 100);
/** Centavos para o campo de texto: 123450 vira "1234,50". */
export const paraCampo = (centavos) => (centavos / 100).toFixed(2).replace(".", ",");

export function valeNoMes(c, mes) {
  if (!c.ativa) return false;
  if (!c.desde) return true;
  if (mes < c.desde) return false;
  return !c.meses || mes < somarMeses(c.desde, c.meses);
}

/** Qual parcela é esta ("3/10"), ou null para conta sem fim. */
export const parcelaDoMes = (c, mes) => {
  if (!c.meses || !c.desde) return null;
  const [a1, m1] = c.desde.split("-").map(Number);
  const [a2, m2] = mes.split("-").map(Number);
  return `${(a2 - a1) * 12 + (m2 - m1) + 1}/${c.meses}`;
};

const pagaNoMes = (c, lancamentos, mes) => lancamentos.some((l) => l.conta === c.id && mesDe(l.data) === mes);

/** Contas fixas do mês ainda não lançadas: o previsto. */
export const previstasDoMes = (contas, lancamentos, mes) => contas.filter((c) => valeNoMes(c, mes) && !pagaNoMes(c, lancamentos, mes)).sort((a, b) => (a.dia ?? 32) - (b.dia ?? 32));

export function resumoDoMes(lancamentos, contas, mes) {
  let entradas = 0;
  let saidas = 0;
  for (const l of lancamentos) {
    if (mesDe(l.data) !== mes) continue;
    if (l.tipo === "entrada") entradas += l.valor;
    else saidas += l.valor;
  }
  let aReceber = 0;
  let aPagar = 0;
  for (const c of previstasDoMes(contas, lancamentos, mes)) c.tipo === "entrada" ? (aReceber += c.valor) : (aPagar += c.valor);
  return { entradas, saidas, saldo: entradas - saidas, aReceber, aPagar, previsto: entradas - saidas + aReceber - aPagar };
}

/**
 * Saldo acumulado dia a dia no mês: lançamentos reais até hoje e, de hoje em diante, as contas previstas no dia
 * delas (sem dia, no último dia do mês). Mostra em que dia o dinheiro aperta.
 */
export function saldoDiaADia(lancamentos, contas, mes, hoje) {
  const previstas = previstasDoMes(contas, lancamentos, mes);
  const dias = diasDoMes(mes);
  let saldo = 0;
  return dias.map((dia, i) => {
    for (const l of lancamentos) if (l.data === dia) saldo += l.tipo === "entrada" ? l.valor : -l.valor;
    const futuro = dia >= hoje;
    if (futuro) for (const c of previstas) if ((c.dia ? Math.min(c.dia, dias.length) : dias.length) === i + 1) saldo += c.tipo === "entrada" ? c.valor : -c.valor;
    return { dia, saldo, previsto: dia > hoje };
  });
}

export function gastosPorCategoria(lancamentos, mes) {
  const m = new Map();
  for (const l of lancamentos) if (l.tipo === "saida" && mesDe(l.data) === mes) m.set(l.categoria || "Outro", (m.get(l.categoria || "Outro") ?? 0) + l.valor);
  return [...m].map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor);
}

export const ultimosMeses = (mes, n) => Array.from({ length: n }, (_, i) => somarMeses(mes, i - n + 1));

export function resumoPatrimonio(itens) {
  const soma = (tipo) => itens.filter((i) => i.tipo === tipo).reduce((s, i) => s + i.valor, 0);
  const reservas = soma("reserva");
  const investimentos = soma("investimento");
  const outros = soma("outro");
  const dividas = soma("divida");
  return { reservas, investimentos, outros, dividas, liquido: reservas + investimentos + outros - dividas };
}

/** Custo fixo mensal (saídas fixas do mês): base da reserva de emergência. */
export const custoFixo = (contas, mes) => contas.filter((c) => c.tipo === "saida" && valeNoMes(c, mes)).reduce((s, c) => s + c.valor, 0);
