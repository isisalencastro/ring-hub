// Datas são texto "AAAA-MM-DD" (dia) ou "AAAA-MM" (mês), no fuso de quem usa. Hora é "HH:MM".

const dois = (n) => String(n).padStart(2, "0");
export const paraData = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const deData = (t) => {
  const [a, m, d] = t.split("-").map(Number);
  return new Date(a, m - 1, d);
};
export const hoje = () => paraData(new Date());
export const agoraHora = () => {
  const d = new Date();
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
};
export const ehData = (t) => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) && paraData(deData(t)) === t;
export const ehMes = (t) => typeof t === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(t);
export const ehHora = (t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

export const somarDias = (dia, n) => {
  const d = deData(dia);
  return paraData(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
export const diasAte = (dia, base) => Math.round((deData(dia) - deData(base)) / 86_400_000);
/** Os `n` dias até o dia, do mais antigo ao dia. */
export const ultimosDias = (dia, n = 7) => Array.from({ length: n }, (_, i) => somarDias(dia, i - n + 1));
/** Segunda-feira da semana do dia. */
export const segundaDe = (dia) => somarDias(dia, -((deData(dia).getDay() + 6) % 7));
export const semanaDe = (dia) => Array.from({ length: 7 }, (_, i) => somarDias(segundaDe(dia), i));

export const mesDe = (dia) => dia.slice(0, 7);
export const diasNoMes = (mes) => {
  const [a, m] = mes.split("-").map(Number);
  return new Date(a, m, 0).getDate();
};
export const somarMeses = (mes, n) => {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}`;
};
export const diasDoMes = (mes) => Array.from({ length: diasNoMes(mes) }, (_, i) => `${mes}-${dois(i + 1)}`);

/** Começo do período ("semana" começa na segunda) até hoje. */
export function inicioDoPeriodo(periodo, dia) {
  if (periodo === "total") return "0000-01-01";
  if (periodo === "mes") return `${mesDe(dia)}-01`;
  if (periodo === "ano") return `${dia.slice(0, 4)}-01-01`;
  return segundaDe(dia);
}

/** Semanas (segunda a domingo) terminando na semana do dia, para o mapa de calor. */
export const semanasAte = (dia, semanas = 26) =>
  Array.from({ length: semanas }, (_, s) => semanaDe(somarDias(dia, (s - semanas + 1) * 7)));
