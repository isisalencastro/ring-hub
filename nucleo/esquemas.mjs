// O formato de cada coleção. Tudo que chega da rede passa por `validar`: campo desconhecido cai fora, campo errado
// vira ErroAcao. Mini-linguagem dos tipos: "texto" (até 200), "texto:N", "longo", "data", "mes", "hora", "int",
// "int:min:max", "num", "bool", "id", "url", "enum:a|b"; "?" no fim = opcional; [tipo] = lista; {…} = objeto.
import { ehData, ehHora, ehMes } from "./datas.mjs";

export class ErroAcao extends Error {}

export const CORES = ["azul", "lilas", "rosa", "coral", "ambar", "verde", "menta", "ceu"];
const COR = `enum:${CORES.join("|")}`;
const REC = { tipo: "enum:diaria|semanal|mensal", dias: ["int:0:6"], dia: "int:1:31?" };

export const COLECOES = {
  tarefas: {
    titulo: "texto",
    nota: "texto:4000?",
    data: "data?",
    hora: "hora?",
    feita: "bool",
    feitaEm: "data?",
    feitasEm: ["data"],
    prioridade: "enum:alta|media|baixa?",
    escopo: "enum:pessoal|profissional?",
    andamento: "bool?",
    etiquetas: ["texto:40"],
    recorrencia: { ...REC, "?": true },
    meta: "id?",
    origem: "texto:40?", // o agente de IA que criou (vazio = a própria pessoa)
  },
  eventos: {
    titulo: "texto",
    data: "data",
    hora: "hora?",
    horaFim: "hora?",
    local: "texto?",
    nota: "texto:2000?",
    recorrencia: { ...REC, "?": true },
    excecoes: ["data"],
    origem: "texto:40?",
  },
  lembretes: { texto: "texto", hora: "hora", dias: ["int:0:6"], ativa: "bool" },
  habitos: { titulo: "texto:60", icone: "texto:8?", cor: COR, dias: ["int:0:6"], feitosEm: ["data"], arquivado: "bool?" },
  agua: { data: "data", copos: "int:0:40" },
  humor: { data: "data", nivel: "int:1:5", nota: "texto:500?" },
  peso: { data: "data", kg: "num" },
  focos: { data: "data", minutos: "int:1:600", materia: "id?", assunto: "texto?" },
  materias: {
    titulo: "texto:80",
    cor: COR,
    provas: [{ titulo: "texto", data: "data" }],
    links: [{ titulo: "texto", url: "url" }],
    arquivada: "bool?",
  },
  topicos: { materia: "id", titulo: "texto", coluna: "enum:estudar|estudando|revisar|dominado" },
  cartoes: {
    materia: "id",
    frente: "texto:1000",
    verso: "texto:4000",
    revisao: { repeticoes: "int:0:10000", intervalo: "int:0:36500", facilidade: "num", proxima: "data", ultima: "data?" },
  },
  revisoes: { data: "data", cartao: "id", resposta: "int:0:3" },
  sessoes: { materia: "id", data: "data", minutos: "int:1:1440" },
  pilares: { nome: "texto:40", cor: COR, nota: "int:0:10?" },
  metas: {
    titulo: "texto",
    pilar: "id?",
    medida: {
      tipo: "enum:habito|estudo|tarefas|economia|treinos|manual",
      alvo: "num",
      periodo: "enum:semana|mes|ano|total?",
      habito: "id?",
      materia: "id?",
      etiqueta: "texto:40?",
      atual: "num?",
      unidade: "texto:20?",
    },
    prazo: "data?",
    concluidaEm: "data?",
  },
  marcos: { titulo: "texto", data: "data", nota: "texto:2000?" },
  lancamentos: {
    descricao: "texto:80",
    valor: "int:1:100000000000",
    tipo: "enum:entrada|saida",
    data: "data",
    categoria: "texto:40?",
    conta: "id?",
    origem: "texto:40?",
  },
  contas: {
    motivo: "texto:80",
    valor: "int:1:100000000000",
    tipo: "enum:entrada|saida",
    dia: "int:1:31?",
    categoria: "texto:40?",
    desde: "mes?",
    meses: "int:1:600?",
    ativa: "bool",
  },
  patrimonio: { nome: "texto:80", tipo: "enum:reserva|investimento|outro|divida", valor: "int:0:100000000000" },
  treinos: {
    data: "data",
    tipo: "enum:musculacao|cardio|luta|esporte|mobilidade|outro",
    titulo: "texto:80?",
    minutos: "int:1:600",
    esforco: "int:1:5?",
    exercicios: [{ nome: "texto:80", series: [{ reps: "int:0:1000", kg: "num" }] }],
    notas: "texto:2000?",
  },
  refeicoes: {
    data: "data",
    hora: "hora",
    tipo: "enum:cafe|almoco|lanche|jantar|ceia",
    itens: [{ nome: "texto:80", gramas: "num", kcal: "num", proteina: "num", carboidrato: "num", gordura: "num" }],
    nota: "texto:500?",
  },
};

/** Preferências: um documento só (id "config"). */
export const CONFIG = {
  nome: "texto:40?",
  metaAgua: "int:1:40?",
  metaKcal: "int:500:10000?",
  metaProteina: "int:0:1000?",
  metaCarboidrato: "int:0:2000?",
  metaGordura: "int:0:1000?",
  metaTreinosSemana: "int:0:14?",
  planoTreino: [{ dia: "int:0:6", tipo: "enum:musculacao|cardio|luta|esporte|mobilidade|outro", titulo: "texto:80?" }],
  pomodoro: "int:5:120?",
  pausa: "int:1:60?",
};

function primitivo(tipo, v, nome) {
  const [base, a, b] = tipo.split(":");
  const erro = (msg) => {
    throw new ErroAcao(`${nome}: ${msg}`);
  };
  switch (base) {
    case "texto":
    case "longo": {
      if (typeof v !== "string") erro("texto esperado");
      const t = v.trim();
      if (!t) erro("vazio");
      if (t.length > Number(a || (base === "longo" ? 20000 : 200))) erro("longo demais");
      return t;
    }
    case "id":
      if (typeof v !== "string" || !/^[\w-]{1,64}$/.test(v)) erro("id inválido");
      return v;
    case "url":
      if (typeof v !== "string" || !/^https?:\/\/\S{1,500}$/.test(v.trim())) erro("link precisa começar com http:// ou https://");
      return v.trim();
    case "data":
      if (!ehData(v)) erro("data inválida");
      return v;
    case "mes":
      if (!ehMes(v)) erro("mês inválido");
      return v;
    case "hora":
      if (!ehHora(v)) erro("hora inválida");
      return v;
    case "bool":
      if (typeof v !== "boolean") erro("sim ou não");
      return v;
    case "num":
      if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1e12) erro("número inválido");
      return v;
    case "int": {
      if (!Number.isSafeInteger(v)) erro("número inteiro esperado");
      if (a !== undefined && v < Number(a)) erro(`mínimo ${a}`);
      if (b !== undefined && v > Number(b)) erro(`máximo ${b}`);
      return v;
    }
    case "enum":
      if (!a.split("|").includes(v)) erro("opção inválida");
      return v;
  }
  throw new Error(`tipo desconhecido ${tipo}`);
}

const vazio = (v) => v === undefined || v === null || v === "";

/** Devolve uma cópia limpa de `valor` no formato `esquema`, ou lança ErroAcao. */
export function validar(esquema, valor, nome = "dados") {
  if (Array.isArray(esquema)) {
    if (vazio(valor)) return [];
    if (!Array.isArray(valor)) throw new ErroAcao(`${nome}: lista esperada`);
    if (valor.length > 5000) throw new ErroAcao(`${nome}: itens demais`);
    return valor.map((v, i) => validar(esquema[0], v, `${nome}[${i}]`));
  }
  if (typeof esquema === "object") {
    if (typeof valor !== "object" || valor === null || Array.isArray(valor)) throw new ErroAcao(`${nome}: objeto esperado`);
    const saida = {};
    for (const [campo, tipo] of Object.entries(esquema)) {
      if (campo === "?") continue;
      const v = valor[campo];
      const opcional = (typeof tipo === "string" && tipo.endsWith("?")) || (typeof tipo === "object" && !Array.isArray(tipo) && tipo["?"]);
      if (vazio(v)) {
        if (Array.isArray(tipo)) saida[campo] = [];
        else if (!opcional) throw new ErroAcao(`${campo}: obrigatório`);
        continue;
      }
      saida[campo] = validar(typeof tipo === "string" ? tipo.replace(/\?$/, "") : tipo, v, campo);
    }
    return saida;
  }
  return primitivo(esquema, valor, nome);
}

const novoId = () => crypto.randomUUID();

/**
 * Aplica uma ação ({ tipo: "criar" | "mudar" | "apagar" | "config", colecao, id, dados }) e devolve o estado novo.
 * O estado antigo não muda. "mudar" junta os campos novos aos antigos e valida o resultado inteiro.
 */
export function aplicar(estado, acao) {
  const a = acao ?? {};
  if (a.tipo === "lote") {
    if (!Array.isArray(a.acoes) || a.acoes.length > 500) throw new ErroAcao("lote inválido");
    return a.acoes.reduce((e, x) => (x?.tipo === "lote" ? e : aplicar(e, x)), estado);
  }
  if (a.tipo === "config") return { ...estado, config: validar(CONFIG, { ...estado.config, ...(a.dados ?? {}) }, "config") };
  const esquema = Object.hasOwn(COLECOES, a.colecao ?? "") ? COLECOES[a.colecao] : null;
  if (!esquema) throw new ErroAcao("coleção desconhecida");
  const lista = estado[a.colecao] ?? [];
  const indice = () => {
    const i = lista.findIndex((x) => x.id === a.id);
    if (i < 0) throw new ErroAcao("item não encontrado");
    return i;
  };
  let nova;
  if (a.tipo === "criar") nova = [...lista, { id: novoId(), ...validar(esquema, a.dados) }];
  else if (a.tipo === "mudar") {
    const i = indice();
    const { id, ...antigo } = lista[i];
    const junto = { ...antigo, ...(a.dados ?? {}) };
    // null num campo opcional apaga o campo.
    for (const k of Object.keys(junto)) if (junto[k] === null) delete junto[k];
    nova = lista.with(i, { id, ...validar(esquema, junto) });
  } else if (a.tipo === "apagar") nova = lista.toSpliced(indice(), 1);
  else throw new ErroAcao("ação desconhecida");
  return { ...estado, [a.colecao]: nova };
}

export const estadoVazio = () => ({ config: {}, ...Object.fromEntries(Object.keys(COLECOES).map((c) => [c, []])) });
