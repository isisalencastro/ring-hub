import { paraData } from "./datas.mjs";

// Interpretador de linguagem natural em português para a captura rápida (o mesmo da RING). Sem IA: regras, testadas.
// Devolve { tipo: tarefa | evento | lembrete | gasto | receita | nota | link | treino, titulo, data?, hora?, valor?,
// url?, recorrencia?, prioridade?, etiquetas, treino? }.
// "ligar pro banco 15h" vira tarefa de hoje às 15:00; "dentista sexta 14:30" vira evento na sexta.


const DIAS_SEMANA = [
  [/\bdomingo\b|\bdom\b/, 0],
  [/\bsegunda(?:[- ]feira)?\b|\bseg\b/, 1],
  [/\bter[cç]a(?:[- ]feira)?\b|\bter\b/, 2],
  [/\bquarta(?:[- ]feira)?\b|\bqua\b/, 3],
  [/\bquinta(?:[- ]feira)?\b|\bqui\b/, 4],
  [/\bsexta(?:[- ]feira)?\b|\bsex\b/, 5],
  [/\bs[aá]bado\b|\bsab\b/, 6],
];

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const PALAVRAS_EVENTO = /\b(reuni[aã]o|consulta|dentista|m[eé]dic[oa]|aula|call|entrevista|encontro|anivers[aá]rio|prova|exame|live|grava[cç][aã]o|evento)\b/;

// O \b do JavaScript não entende acento ("às", "amanhã"). R() troca \b por uma fronteira que entende.
const FRONTEIRA = String.raw`(?:(?<![\p{L}\p{N}_])(?=[\p{L}\p{N}_])|(?<=[\p{L}\p{N}_])(?![\p{L}\p{N}_]))`;
function R(re, flags = "") {
  const fonte = typeof re === "string" ? re : re.source;
  const f = typeof re === "string" ? flags : re.flags;
  return new RegExp(fonte.split("\\b").join(FRONTEIRA), f.includes("u") ? f : f + "u");
}


function somarDias(base, dias) {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);
}

function semAcento(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function interpretar(entrada, agora = new Date()) {
  const texto = entrada.trim().replace(/\s+/g, " ");
  const etiquetas = [];
  let resto = texto;
  const tirar = (re) => {
    resto = resto.replace(R(re), " ");
  };
  // Busca em minúsculas, mas tira do texto original na mesma posição.
  const achar = (re) => {
    const m = resto.toLowerCase().match(R(re));
    if (m && m.index !== undefined) {
      resto = resto.slice(0, m.index) + " " + resto.slice(m.index + m[0].length);
    }
    return m;
  };

  let tipo = "tarefa";

  // Prefixos explícitos.
  const prefixo = resto.match(/^(nota|n|gasto|lembrete|tarefa|evento|treino)\s*:\s*/i);
  if (prefixo) {
    const p = prefixo[1].toLowerCase();
    tipo = p === "n" ? "nota" : p;
    resto = resto.slice(prefixo[0].length);
    if (tipo === "nota") {
      return { tipo, titulo: capitalizar(resto.trim()), etiquetas: [] };
    }
  }

  // Link.
  const url = resto.match(R(/\bhttps?:\/\/\S+/i));
  if (url) {
    tirar(/\bhttps?:\/\/\S+/i);
    const titulo = limpar(resto);
    return { tipo: "link", titulo: titulo || url[0], url: url[0], etiquetas: [] };
  }

  // Etiquetas (#estudos) e prioridade (! ou urgente).
  for (const m of resto.matchAll(/#([\p{L}\d_-]+)/gu)) etiquetas.push(m[1].toLowerCase());
  tirar(/#[\p{L}\d_-]+/gu);
  let prioridade;
  if (R(/(^|\s)!+(\s|$)|\burgente\b/i).test(resto)) {
    prioridade = "alta";
    tirar(/(^|\s)!+(?=\s|$)|\burgente\b/gi);
  }

  // Gasto: "gastei 30 no mercado", "paguei R$ 12,50 uber", "gasto: 40 farmácia".
  const ehGasto = tipo === "gasto" || R(/^\s*(gastei|paguei|comprei)\b/i).test(resto);
  if (ehGasto) {
    achar(/^\s*(gastei|paguei|comprei)\b/);
    const v = achar(/(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:reais|r\$)?/);
    const valor = v ? Number(v[1].replace(",", ".")) : undefined;
    const titulo = limpar(resto.replace(/^\s*(no|na|em|com|de)\s+/i, " "));
    return { tipo: "gasto", titulo: capitalizar(titulo), valor, data: paraData(agora), etiquetas };
  }

  // Receita: "recebi 500 do freela", "entrou 3000 salário".
  if (R(/^\s*(recebi|ganhei|entrou|caiu)\b/i).test(resto)) {
    achar(/^\s*(recebi|ganhei|entrou|caiu)\b/);
    const v = achar(/(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)\s*(?:reais|r\$)?/);
    const valor = v ? Number(v[1].replace(",", ".")) : undefined;
    const titulo = limpar(resto.replace(/^\s*(do|da|de|no|na|em|com|o|a)\s+/i, " "));
    return { tipo: "receita", titulo: capitalizar(titulo), valor, data: paraData(agora), etiquetas };
  }

  // Treino feito: começa com o verbo (treinei, malhei, corri, lutei, fiz boxe…) ou com "treino:".
  if (tipo === "treino" || R(/^\s*(treinei|malhei|corri|pedalei|nadei|lutei|fiz\s+(?:boxe|muscula[cç][aã]o|academia|treino|cardio|corrida|sparring))\b/i).test(resto)) {
    const baixo = semAcento(resto.toLowerCase());
    const tipoTreino = /boxe|luta|lutei|sparring|muay|jiu/.test(baixo)
      ? "luta"
      : /muscula|academia|malhei|perna|peito|costas|braco|ombro|gluteo|treino [abc]\b/.test(baixo)
        ? "musculacao"
        : /corri|corrida|cardio|esteira|bike|pedalei|caminhada|nadei|natacao|hiit/.test(baixo)
          ? "cardio"
          : "outro";
    const ontem = achar(/\bontem\b/);
    const hm = achar(/\b(\d{1,2})\s*h\s*(\d{1,2})\b/);
    const horas = !hm && achar(/\b(\d{1,2}(?:[.,]\d)?)\s*(?:h|hora|horas)\b/);
    const min = !hm && achar(/\b(\d{1,3})\s*(?:min|mins|minutos?)\b/);
    const minutos = hm ? Number(hm[1]) * 60 + Number(hm[2]) : horas ? Math.round(Number(horas[1].replace(",", ".")) * 60) + (min ? Number(min[1]) : 0) : min ? Number(min[1]) : 60;
    const r = achar(/\b(\d{1,2})\s*(?:rounds?|assaltos?)\b/);
    achar(/^\s*(treinei|malhei|corri|pedalei|nadei|lutei|fiz)\b/);
    const titulo = limpar(resto.replace(/^\s*(de|no|na|em|um|uma|o|a)\s+/i, " ").replace(/[,;.]+\s*$/, ""));
    return {
      tipo: "treino",
      titulo: capitalizar(titulo) || { luta: "Luta", musculacao: "Musculação", cardio: "Cardio", outro: "Treino" }[tipoTreino],
      data: paraData(ontem ? somarDias(agora, -1) : agora),
      etiquetas,
      treino: { tipo: tipoTreino, minutos: Math.max(1, Math.min(600, minutos)), ...(r && { rounds: Number(r[1]) }) },
    };
  }

  // Lembrete.
  if (R(/^\s*(me\s+)?lembr(ar|a|e)\b|^\s*lembrete\b/i).test(resto)) {
    tipo = "lembrete";
    achar(/^\s*(me\s+)?lembr(ar|a|e)(\s+de)?\b|^\s*lembrete\b/);
  }

  // Recorrência.
  let recorrencia;
  if (achar(/\b(todo\s+dia|todos\s+os\s+dias|diariamente)\b(?!\s+\d)/)) recorrencia = { tipo: "diaria" };
  const mensal = achar(/\btodo\s+dia\s+(\d{1,2})\b|\btodo\s+m[eê]s\s+(?:no\s+)?dia\s+(\d{1,2})\b/);
  if (mensal) recorrencia = { tipo: "mensal", dia: Number(mensal[1] ?? mensal[2]) };
  else if (achar(/\b(todo\s+m[eê]s|mensalmente)\b/)) recorrencia = { tipo: "mensal", dia: agora.getDate() };
  const semanal = resto.toLowerCase().match(R(/\b(?:toda|todo)\s+(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(?:[- ]feira)?\b/));
  if (semanal) {
    const dia = DIAS_SEMANA.find(([re]) => R(re).test(semanal[1]))[1];
    recorrencia = { tipo: "semanal", dias: [dia] };
    achar(/\b(?:toda|todo)\s+(segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(?:[- ]feira)?\b/);
  } else if (achar(/\b(toda\s+semana|semanalmente)\b/)) {
    recorrencia = { tipo: "semanal", dias: [agora.getDay()] };
  }

  // Data.
  let data;
  const lower = () => resto.toLowerCase();
  if (achar(/\bdepois\s+de\s+amanh[aã]\b/)) data = somarDias(agora, 2);
  else if (achar(/\bamanh[aã]\b/)) data = somarDias(agora, 1);
  else if (achar(/\bhoje\b/)) data = agora;
  else if (achar(/\b(semana\s+que\s+vem|pr[oó]xima\s+semana)\b/)) data = somarDias(agora, 7);
  const emDias = achar(/\b(?:em|daqui\s+a)\s+(\d{1,3})\s+dias?\b/);
  if (emDias) data = somarDias(agora, Number(emDias[1]));
  const barra = achar(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (barra) {
    let ano = barra[3] ? Number(barra[3]) : agora.getFullYear();
    if (ano < 100) ano += 2000;
    data = new Date(ano, Number(barra[2]) - 1, Number(barra[1]));
    if (!barra[3] && data < somarDias(agora, 0)) data = new Date(ano + 1, Number(barra[2]) - 1, Number(barra[1]));
  }
  const porExtenso = lower().match(R(`\\b(\\d{1,2})\\s+de\\s+(${MESES.join("|")}|marco)\\b`));
  if (porExtenso) {
    achar(new RegExp(`\\b(?:dia\\s+)?(\\d{1,2})\\s+de\\s+(${MESES.join("|")}|marco)\\b`));
    const mes = porExtenso[2] === "marco" ? 2 : MESES.indexOf(porExtenso[2]);
    data = new Date(agora.getFullYear(), mes, Number(porExtenso[1]));
    if (data < somarDias(agora, 0)) data = new Date(agora.getFullYear() + 1, mes, Number(porExtenso[1]));
  }
  if (!data && !recorrencia) {
    const dia = achar(/\bdia\s+(\d{1,2})\b/);
    if (dia) {
      const n = Number(dia[1]);
      data = new Date(agora.getFullYear(), agora.getMonth(), n);
      if (n < agora.getDate()) data = new Date(agora.getFullYear(), agora.getMonth() + 1, n);
    }
  }
  if (!data && !recorrencia) {
    for (const [re, dia] of DIAS_SEMANA) {
      const m = lower().match(R(`(?:\\b(?:na|no|nesta|neste|pr[oó]xim[ao])\\s+)?(?:${re.source})`));
      if (m) {
        achar(new RegExp(`(?:\\b(?:na|no|nesta|neste|pr[oó]xim[ao])\\s+)?(?:${re.source})`));
        data = somarDias(agora, (dia - agora.getDay() + 7) % 7);
        break;
      }
    }
  }

  // Hora: 15h, 15h30, 15:30, às 9, 3 da tarde, meio-dia, meia-noite.
  let hora;
  const p2 = (n) => String(n).padStart(2, "0");
  if (achar(/\b(?:[àa]s?\s+)?meio[- ]dia\b/)) hora = "12:00";
  else if (achar(/\b(?:[àa]s?\s+)?meia[- ]noite\b/)) hora = "00:00";
  else {
    const h = achar(
      /\b(?:[àa]s?\s+)?(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?:\s*(?:da|de)\s+(manh[aã]|tarde|noite))?|\b[àa]s?\s+(\d{1,2})(?:\s*(?:da|de)\s+(manh[aã]|tarde|noite))?\b|\b(\d{1,2})\s+(?:da|de)\s+(manh[aã]|tarde|noite)\b/,
    );
    if (h) {
      let hh = Number(h[1] ?? h[5] ?? h[7]);
      const mm = Number(h[2] ?? h[3] ?? 0);
      const periodo = semAcento(h[4] ?? h[6] ?? h[8] ?? "");
      if ((periodo === "tarde" || periodo === "noite") && hh < 12) hh += 12;
      if (hh <= 23 && mm <= 59) hora = `${p2(hh)}:${p2(mm)}`;
    }
  }

  if (hora && !data && !recorrencia) data = agora;
  if (tipo === "tarefa" && R(PALAVRAS_EVENTO).test(lower()) && (hora || data)) tipo = "evento";

  // "me lembra amanhã às 9h de ligar": sem a data e a hora, sobra "de ligar".
  const titulo = capitalizar(limpar(tipo === "lembrete" ? resto.replace(/^\s*(de|que)\s+/i, " ") : resto));
  const c = { tipo, titulo, etiquetas };
  if (data) c.data = paraData(data);
  if (hora) c.hora = hora;
  if (recorrencia) c.recorrencia = recorrencia;
  if (prioridade) c.prioridade = prioridade;
  return c;
}

function limpar(t) {
  return t
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .replace(R(/\s+(de|do|da|no|na|em|para|pra|pro|às|as|a)$/i), "")
    .trim();
}

function capitalizar(t) {
  return t.charAt(0).toUpperCase() + t.slice(1);
}
