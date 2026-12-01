// O RING Hub como servidor MCP (Model Context Protocol): a IA pessoal da pessoa lê o hub, escreve nele e guarda o
// que aprende sobre ela na pasta Aprendizados da IA da KnowledgeBase. Transporte "Streamable HTTP" sem sessão (cada POST em /mcp
// é uma mensagem JSON-RPC e a resposta vem no corpo); clientes só de stdio usam a ponte mcp-stdio.mjs.
// Cada agente entra com uma chave própria, só leitura ou leitura e escrita. Nada aqui apaga coisa nenhuma.
import { hoje as hojeDe, mesDe, somarDias } from "./nucleo/datas.mjs";
import { tarefasDoDia, eventosDoDia, atrasada, valeNoDia, sequencia, alternarHabito, tarefaFeitaEm, alternarTarefa } from "./nucleo/vida.mjs";
import { cartoesParaHoje, proximasProvas, minutosPorMateria, revisaoNova } from "./nucleo/estudos.mjs";
import { resumoDoMes, previstasDoMes, gastosPorCategoria, categoriaSugerida, dinheiro } from "./nucleo/financas.mjs";
import { progresso } from "./nucleo/metas.mjs";
import { interpretar } from "./nucleo/linguagem.mjs";
import { PASTA_MEMORIA, PERFIL, caminhoDoAssunto, comFato } from "./nucleo/memoria.mjs";
import { ErroAcao } from "./nucleo/esquemas.mjs";
import { SECOES, secaoDaNota, caminhoDaSessao, textoDaSessao } from "./nucleo/secoes.mjs";

export const VERSAO_PROTOCOLO = "2025-06-18";

const INSTRUCOES = `Este é o RING Hub da pessoa: tarefas, agenda, estudos, finanças, saúde e a KnowledgeBase dela, no computador dela.
Comece lendo "memorias" (o Perfil e o que já foi aprendido) para saber com quem está falando.
Quando aprender algo duradouro sobre a pessoa (preferência, rotina, objetivo, jeito de estudar), guarde com "lembrar", um fato curto por vez, no assunto certo. Não guarde segredos, senhas ou dados de terceiros.
Para criar coisas a partir do que ela disser, prefira "capturar" com a frase dela ("dentista sexta 14:30", "gastei 30 no mercado").
Ao fim de uma sessão de trabalho com a pessoa (código, estudo, projeto), documente com "registrar_sessao": o que foi feito, as decisões e os próximos passos.
Responda em português do Brasil. Datas no formato AAAA-MM-DD.`;

const obj = (props, req = []) => ({ type: "object", properties: props, required: req, additionalProperties: false });
const S = (description, extra = {}) => ({ type: "string", description, ...extra });

// Cada ferramenta: escopo, descrição, esquema de entrada e a função. "escrever" exige chave de leitura e escrita.
const FERRAMENTAS = {
  resumo_do_dia: {
    escopo: "ler",
    descricao: "O dia da pessoa: compromissos, tarefas (com as atrasadas), hábitos, foco, água, cartões para revisar, provas chegando e saldo do mês.",
    entrada: obj({ dia: S("Dia AAAA-MM-DD (padrão: hoje)") }),
    fazer: ({ e }, { dia }) => {
      const d = dia || hojeDe();
      const mes = resumoDoMes(e.lancamentos, e.contas, mesDe(d));
      return {
        dia: d,
        compromissos: eventosDoDia(e.eventos, d).map((x) => ({ id: x.id, titulo: x.titulo, hora: x.hora ?? null, fim: x.horaFim ?? null, local: x.local ?? null })),
        tarefas: tarefasDoDia(e.tarefas, d, hojeDe()).map((t) => ({ id: t.id, titulo: t.titulo, hora: t.hora ?? null, feita: tarefaFeitaEm(t, d), atrasada: !!atrasada(t, hojeDe()), prioridade: t.prioridade ?? null })),
        habitos: e.habitos.filter((h) => !h.arquivado && valeNoDia(h, d)).map((h) => ({ id: h.id, titulo: h.titulo, feito: h.feitosEm.includes(d), dias_seguidos: sequencia(h, d) })),
        foco_min: e.focos.filter((f) => f.data === d).reduce((s, f) => s + f.minutos, 0),
        agua: { copos: e.agua.find((a) => a.data === d)?.copos ?? 0, meta: e.config.metaAgua ?? 8 },
        cartoes_para_revisar: cartoesParaHoje(e.cartoes, d).length,
        provas_proximas: proximasProvas(e.materias, d).slice(0, 5).map((p) => ({ titulo: p.titulo, materia: p.materia.titulo, data: p.data, faltam_dias: p.faltam })),
        dinheiro_no_mes: { entrou: dinheiro(mes.entradas), saiu: dinheiro(mes.saidas), saldo: dinheiro(mes.saldo), previsto_no_fim: dinheiro(mes.previsto) },
      };
    },
  },
  listar_tarefas: {
    escopo: "ler",
    descricao: "Lista tarefas. filtro: abertas (padrão), atrasadas, hoje, concluidas ou todas. Pode filtrar por etiqueta.",
    entrada: obj({ filtro: S("abertas | atrasadas | hoje | concluidas | todas", { enum: ["abertas", "atrasadas", "hoje", "concluidas", "todas"] }), etiqueta: S("Etiqueta sem #") }),
    fazer: ({ e }, { filtro = "abertas", etiqueta }) => {
      const d = hojeDe();
      let l = e.tarefas;
      if (etiqueta) l = l.filter((t) => t.etiquetas.includes(etiqueta.toLowerCase()));
      if (filtro === "abertas") l = l.filter((t) => t.recorrencia || !t.feita);
      if (filtro === "atrasadas") l = l.filter((t) => atrasada(t, d));
      if (filtro === "hoje") l = tarefasDoDia(l, d, d);
      if (filtro === "concluidas") l = l.filter((t) => !t.recorrencia && t.feita);
      return l.slice(0, 100).map((t) => ({ id: t.id, titulo: t.titulo, data: t.data ?? null, hora: t.hora ?? null, feita: t.feita, prioridade: t.prioridade ?? null, etiquetas: t.etiquetas, repete: !!t.recorrencia }));
    },
  },
  agenda: {
    escopo: "ler",
    descricao: "Compromissos de um período (padrão: os próximos 7 dias).",
    entrada: obj({ de: S("AAAA-MM-DD"), dias: { type: "integer", minimum: 1, maximum: 60, description: "Quantos dias (padrão 7)" } }),
    fazer: ({ e }, { de, dias = 7 }) => {
      const ini = de || hojeDe();
      return Array.from({ length: dias }, (_, i) => somarDias(ini, i))
        .map((d) => ({ dia: d, compromissos: eventosDoDia(e.eventos, d).map((x) => ({ titulo: x.titulo, hora: x.hora ?? null, fim: x.horaFim ?? null, local: x.local ?? null })) }))
        .filter((x) => x.compromissos.length);
    },
  },
  estudos: {
    escopo: "ler",
    descricao: "Matérias com minutos da semana, provas, cartões para revisar hoje e tópicos por coluna.",
    entrada: obj({}),
    fazer: ({ e }) => {
      const d = hojeDe();
      const min = minutosPorMateria(e.sessoes, d, 7);
      return e.materias.filter((m) => !m.arquivada).map((m) => ({
        id: m.id,
        materia: m.titulo,
        minutos_semana: min.get(m.id) ?? 0,
        provas: m.provas.filter((p) => p.data >= d),
        cartoes_hoje: cartoesParaHoje(e.cartoes, d, m.id).length,
        topicos: Object.fromEntries(["estudar", "estudando", "revisar", "dominado"].map((c) => [c, e.topicos.filter((t) => t.materia === m.id && t.coluna === c).map((t) => t.titulo)])),
      }));
    },
  },
  financas: {
    escopo: "ler",
    descricao: "Resumo do dinheiro de um mês: entradas, saídas, saldo, previsto, contas fixas pendentes e gastos por categoria.",
    entrada: obj({ mes: S("AAAA-MM (padrão: mês atual)") }),
    fazer: ({ e }, { mes }) => {
      const m = mes || mesDe(hojeDe());
      const r = resumoDoMes(e.lancamentos, e.contas, m);
      return {
        mes: m,
        entrou: dinheiro(r.entradas), saiu: dinheiro(r.saidas), saldo: dinheiro(r.saldo), previsto_no_fim: dinheiro(r.previsto),
        ainda_vai: previstasDoMes(e.contas, e.lancamentos, m).map((c) => ({ conta: c.motivo, dia: c.dia ?? null, valor: dinheiro(c.valor), tipo: c.tipo })),
        por_categoria: gastosPorCategoria(e.lancamentos, m).map((c) => ({ categoria: c.categoria, valor: dinheiro(c.valor) })),
      };
    },
  },
  habitos_e_metas: {
    escopo: "ler",
    descricao: "Hábitos com sequência e metas com progresso.",
    entrada: obj({}),
    fazer: ({ e }) => {
      const d = hojeDe();
      return {
        habitos: e.habitos.filter((h) => !h.arquivado).map((h) => ({ id: h.id, titulo: h.titulo, feito_hoje: h.feitosEm.includes(d), dias_seguidos: sequencia(h, d) })),
        metas: e.metas.filter((m) => !m.concluidaEm).map((m) => { const p = progresso(m, e, d); return { titulo: m.titulo, progresso: `${Math.round(p.fracao * 100)}%`, atual: p.atual, alvo: p.alvo, unidade: p.unidade, prazo: m.prazo ?? null }; }),
      };
    },
  },
  buscar: {
    escopo: "ler",
    descricao: "Busca em tudo: tarefas, agenda, matérias, cartões, metas e o texto das notas da KnowledgeBase.",
    entrada: obj({ texto: S("O que procurar") }, ["texto"]),
    fazer: async ({ e, kb }, { texto }) => {
      const t = String(texto).toLowerCase();
      const tem = (...c) => c.some((x) => String(x ?? "").toLowerCase().includes(t));
      return {
        tarefas: e.tarefas.filter((x) => tem(x.titulo, x.nota)).slice(0, 20).map((x) => ({ id: x.id, titulo: x.titulo, data: x.data ?? null })),
        compromissos: e.eventos.filter((x) => tem(x.titulo, x.local)).slice(0, 20).map((x) => ({ titulo: x.titulo, data: x.data })),
        cartoes: e.cartoes.filter((x) => tem(x.frente, x.verso)).slice(0, 20).map((x) => ({ frente: x.frente, verso: x.verso })),
        notas: (await kb.buscar(texto)).slice(0, 20).map((n) => ({ caminho: n.caminho, titulo: n.titulo, trecho: n.trecho })),
      };
    },
  },
  listar_notas: {
    escopo: "ler",
    descricao: "Notas da KnowledgeBase (Markdown), com links e tags. Filtra por seção (notas, diario, estudos, sessoes, ia) ou por pasta.",
    entrada: obj({ secao: S("Seção da KB", { enum: SECOES.map((s) => s.id) }), pasta: S("Pasta, ex.: Estudos/Algoritmos") }),
    fazer: async ({ kb }, { secao, pasta }) => {
      const { notas } = await kb.listar();
      return notas
        .filter((n) => (!pasta || n.caminho.startsWith(pasta.replace(/\/$/, "") + "/")) && (!secao || secaoDaNota(n.caminho) === secao))
        .slice(0, 300)
        .map((n) => ({ caminho: n.caminho, secao: secaoDaNota(n.caminho), links: n.links, tags: n.tags }));
    },
  },
  ler_nota: {
    escopo: "ler",
    descricao: "O texto Markdown de uma nota da KnowledgeBase.",
    entrada: obj({ caminho: S("Caminho, ex.: TIL/Array.at.md") }, ["caminho"]),
    fazer: async ({ kb }, { caminho }) => ({ caminho, texto: await kb.ler(caminho) }),
  },
  memorias: {
    escopo: "ler",
    descricao: "Tudo o que a IA já sabe sobre a pessoa: o Perfil e os fatos aprendidos por assunto (pasta Aprendizados da IA). Leia no começo da conversa.",
    entrada: obj({ assunto: S("Só um assunto, ex.: Estudos") }),
    fazer: async ({ kb }, { assunto }) => {
      const { notas } = await kb.listar();
      const da = notas.filter((n) => n.caminho.startsWith(PASTA_MEMORIA + "/") && (!assunto || n.caminho === caminhoDoAssunto(assunto) || n.caminho === PERFIL));
      return Promise.all(da.map(async (n) => ({ caminho: n.caminho, texto: await kb.ler(n.caminho) })));
    },
  },

  // ---------- escrita ----------
  registrar_sessao: {
    escopo: "escrever",
    descricao: "Documenta uma sessão de trabalho na KnowledgeBase (Sessões/AAAA-MM-DD Título.md): resumo, o que foi feito, decisões e próximos passos. Mesmo título no mesmo dia entra como continuação.",
    entrada: obj(
      {
        titulo: S("Título curto, ex.: Deploy do portfólio"),
        resumo: S("Duas ou três frases sobre a sessão"),
        feito: { type: "array", items: { type: "string" }, description: "O que foi feito, um item por linha" },
        decisoes: { type: "array", items: { type: "string" }, description: "Decisões tomadas e por quê" },
        proximos: { type: "array", items: { type: "string" }, description: "Próximos passos (viram caixas de marcar)" },
        projeto: S("Projeto, se houver"),
      },
      ["titulo"],
    ),
    fazer: async ({ kb, agente }, a) => {
      const dia = hojeDe();
      const caminho = caminhoDaSessao(dia, a.titulo);
      const atual = await kb.ler(caminho).catch(() => "");
      const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      let texto;
      try {
        texto = textoDaSessao(atual, { ...a, autor: agente.nome, dia, hora });
      } catch (e) {
        throw new ErroAcao(e.message);
      }
      await kb.salvar(caminho, texto);
      return { caminho, continuacao: !!atual };
    },
  },
  lembrar: {
    escopo: "escrever",
    descricao: "Guarda um fato duradouro sobre a pessoa na memória (Aprendizados da IA/<assunto>.md). Um fato curto por chamada. Repetido não entra de novo. Nunca guarde senhas, dados de cartão ou segredos.",
    entrada: obj({ fato: S("O fato, em uma frase. Ex.: Prefere estudar à noite, depois das 20h"), assunto: S("Assunto: Rotina, Estudos, Carreira, Saúde, Dinheiro, Preferências, Projetos…") }, ["fato", "assunto"]),
    fazer: async ({ kb, agente }, { fato, assunto }) => {
      if (/senha|password|cart[aã]o de cr[eé]dito|cvv|token|chave (de )?api/i.test(fato)) throw new ErroAcao("isso parece um segredo; a memória não guarda segredos");
      const caminho = caminhoDoAssunto(assunto);
      const atual = await kb.ler(caminho).catch(() => "");
      const { texto, novo } = comFato(atual, { assunto, fato, fonte: agente.nome, dia: hojeDe() });
      if (novo) await kb.salvar(caminho, texto);
      return { caminho, guardado: novo, motivo: novo ? undefined : "já estava na memória" };
    },
  },
  capturar: {
    escopo: "escrever",
    descricao: 'Cria a coisa certa a partir de uma frase em português, como a captura do app: "dentista sexta 14:30" (compromisso), "pagar internet todo dia 10" (tarefa), "gastei 32 no almoço" (gasto), "recebi 500 do freela", "treinei 40 min", "nota: ideia X".',
    entrada: obj({ frase: S("A frase, do jeito que a pessoa falaria") }, ["frase"]),
    fazer: async (ctx, { frase }) => capturar(ctx, frase),
  },
  criar_tarefa: {
    escopo: "escrever",
    descricao: "Cria uma tarefa.",
    entrada: obj({ titulo: S("Título"), data: S("AAAA-MM-DD"), hora: S("HH:MM"), prioridade: S("alta | media | baixa", { enum: ["alta", "media", "baixa"] }), etiquetas: { type: "array", items: { type: "string" } }, nota: S("Detalhes") }, ["titulo"]),
    fazer: async ({ agir, agente }, a) => {
      const e = await agir({ tipo: "criar", colecao: "tarefas", dados: { ...a, etiquetas: (a.etiquetas ?? []).map((x) => String(x).replace(/^#/, "").toLowerCase()), feita: false, origem: agente.nome } });
      return { criada: e.tarefas.at(-1) };
    },
  },
  concluir_tarefa: {
    escopo: "escrever",
    descricao: "Marca uma tarefa como feita (ou desmarca). Em tarefa que se repete, vale só para o dia.",
    entrada: obj({ id: S("id da tarefa (de listar_tarefas)"), dia: S("AAAA-MM-DD, para tarefa que se repete") }, ["id"]),
    fazer: async ({ e, agir }, { id, dia }) => {
      const t = e.tarefas.find((x) => x.id === id);
      if (!t) throw new ErroAcao("tarefa não encontrada");
      const novo = await agir({ tipo: "mudar", colecao: "tarefas", id, dados: alternarTarefa(t, dia || hojeDe()) });
      const atual = novo.tarefas.find((x) => x.id === id);
      return { id, titulo: t.titulo, feita: tarefaFeitaEm(atual, dia || hojeDe()) };
    },
  },
  criar_compromisso: {
    escopo: "escrever",
    descricao: "Marca um compromisso na agenda.",
    entrada: obj({ titulo: S("Título"), data: S("AAAA-MM-DD"), hora: S("HH:MM"), hora_fim: S("HH:MM"), local: S("Onde") }, ["titulo", "data"]),
    fazer: async ({ agir, agente }, a) => {
      const e = await agir({ tipo: "criar", colecao: "eventos", dados: { titulo: a.titulo, data: a.data, hora: a.hora, horaFim: a.hora_fim, local: a.local, excecoes: [], origem: agente.nome } });
      return { criado: e.eventos.at(-1) };
    },
  },
  marcar_habito: {
    escopo: "escrever",
    descricao: "Marca (ou desmarca) um hábito como feito no dia.",
    entrada: obj({ id: S("id do hábito (de resumo_do_dia ou habitos_e_metas)"), dia: S("AAAA-MM-DD (padrão: hoje)") }, ["id"]),
    fazer: async ({ e, agir }, { id, dia }) => {
      const h = e.habitos.find((x) => x.id === id);
      if (!h) throw new ErroAcao("hábito não encontrado");
      const d = dia || hojeDe();
      await agir({ tipo: "mudar", colecao: "habitos", id, dados: alternarHabito(h, d) });
      return { habito: h.titulo, dia: d, feito: !h.feitosEm.includes(d) };
    },
  },
  criar_cartao: {
    escopo: "escrever",
    descricao: "Cria um cartão de revisão espaçada numa matéria (pergunta e resposta).",
    entrada: obj({ materia: S("Nome ou id da matéria"), frente: S("Pergunta"), verso: S("Resposta") }, ["materia", "frente", "verso"]),
    fazer: async ({ e, agir }, { materia, frente, verso }) => {
      const m = e.materias.find((x) => x.id === materia || x.titulo.toLowerCase() === String(materia).toLowerCase());
      if (!m) throw new ErroAcao(`matéria não encontrada. Existem: ${e.materias.map((x) => x.titulo).join(", ") || "nenhuma"}`);
      await agir({ tipo: "criar", colecao: "cartoes", dados: { materia: m.id, frente, verso, revisao: revisaoNova(hojeDe()) } });
      return { materia: m.titulo, frente };
    },
  },
  escrever_nota: {
    escopo: "escrever",
    descricao: "Cria ou atualiza uma nota Markdown na KnowledgeBase. modo: criar (falha se existir), acrescentar (no fim) ou substituir.",
    entrada: obj({ caminho: S("Ex.: TIL/Closures em JS.md"), texto: S("Markdown"), modo: S("criar | acrescentar | substituir", { enum: ["criar", "acrescentar", "substituir"] }) }, ["caminho", "texto"]),
    fazer: async ({ kb }, { caminho, texto, modo = "criar" }) => {
      const c = /\.md$/i.test(caminho) ? caminho : `${caminho}.md`;
      if (modo === "acrescentar") {
        const atual = await kb.ler(c).catch(() => "");
        await kb.salvar(c, `${atual.replace(/\s*$/, "")}\n\n${texto}\n`);
      } else await kb.salvar(c, texto, { nova: modo === "criar" });
      return { caminho: c, modo };
    },
  },
};

async function capturar({ agir, kb, agente }, frase) {
  const c = interpretar(frase);
  const dia = hojeDe();
  const rec = c.recorrencia ? { tipo: c.recorrencia.tipo, dias: c.recorrencia.dias ?? [], ...(c.recorrencia.tipo === "mensal" ? { dia: c.recorrencia.dia } : {}) } : undefined;
  if (c.tipo === "nota" || c.tipo === "link") {
    const caminho = `Notas rápidas/${dia} ${(c.titulo || "Nota").replace(/[\\/:*?"<>|#^[\]]/g, " ").trim().slice(0, 80)}.md`;
    await kb.salvar(caminho, `# ${c.titulo}\n\n${c.url ?? ""}\n`);
    return { entendeu: "nota", caminho };
  }
  if (c.tipo === "gasto" || c.tipo === "receita") {
    if (!c.valor) throw new ErroAcao("faltou o valor");
    const descricao = c.titulo || (c.tipo === "gasto" ? "Gasto" : "Entrada");
    await agir({ tipo: "criar", colecao: "lancamentos", dados: { descricao, valor: Math.round(c.valor * 100), tipo: c.tipo === "gasto" ? "saida" : "entrada", data: c.data ?? dia, categoria: categoriaSugerida(descricao), origem: agente.nome } });
    return { entendeu: c.tipo, descricao, valor: c.valor };
  }
  if (c.tipo === "treino") {
    await agir({ tipo: "criar", colecao: "treinos", dados: { data: c.data ?? dia, tipo: c.treino.tipo, titulo: c.titulo || undefined, minutos: c.treino.minutos, exercicios: [] } });
    return { entendeu: "treino", minutos: c.treino.minutos };
  }
  if (c.tipo === "evento") {
    await agir({ tipo: "criar", colecao: "eventos", dados: { titulo: c.titulo, data: c.data ?? dia, hora: c.hora, recorrencia: rec, excecoes: [], origem: agente.nome } });
    return { entendeu: "compromisso", titulo: c.titulo, data: c.data ?? dia, hora: c.hora ?? null };
  }
  await agir({ tipo: "criar", colecao: "tarefas", dados: { titulo: c.titulo || frase, data: c.data ?? (rec ? dia : undefined), hora: c.hora, prioridade: c.prioridade, etiquetas: c.etiquetas, recorrencia: rec, feita: false, origem: agente.nome } });
  return { entendeu: "tarefa", titulo: c.titulo, data: c.data ?? null, hora: c.hora ?? null, repete: !!rec };
}

/**
 * Atende uma mensagem JSON-RPC. ctx: { estado(), agir(acao), kb, agente: { nome, escopo }, registrar(ferramenta, args, ok) }.
 * Devolve a resposta, ou null para notificações.
 */
export async function atender(msg, ctx) {
  const resp = (result) => ({ jsonrpc: "2.0", id: msg.id, result });
  const erro = (code, message) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return erro(-32600, "pedido inválido");
  if (msg.id === undefined) return null; // notificação (notifications/initialized etc.)
  const p = msg.params ?? {};
  switch (msg.method) {
    case "initialize":
      return resp({ protocolVersion: VERSAO_PROTOCOLO, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "ring-hub", title: "RING Hub", version: "2.2.0" }, instructions: INSTRUCOES });
    case "ping":
      return resp({});
    case "tools/list":
      return resp({
        tools: Object.entries(FERRAMENTAS)
          .filter(([, f]) => f.escopo === "ler" || ctx.agente.escopo === "escrever")
          .map(([name, f]) => ({ name, description: f.descricao, inputSchema: f.entrada, annotations: { readOnlyHint: f.escopo === "ler", destructiveHint: false } })),
      });
    case "tools/call": {
      const f = FERRAMENTAS[p.name];
      if (!f || !Object.hasOwn(FERRAMENTAS, p.name)) return erro(-32602, `ferramenta desconhecida: ${p.name}`);
      if (f.escopo === "escrever" && ctx.agente.escopo !== "escrever") return resp({ isError: true, content: [{ type: "text", text: "Esta chave é só de leitura. Peça à pessoa para dar permissão de escrita na área Agentes do hub." }] });
      try {
        const args = p.arguments ?? {};
        const r = await f.fazer({ e: ctx.estado(), kb: ctx.kb, agir: ctx.agir, agente: ctx.agente }, args);
        ctx.registrar(p.name, args, true, f.escopo === "escrever");
        return resp({ content: [{ type: "text", text: JSON.stringify(r, null, 1) }], structuredContent: Array.isArray(r) ? { itens: r } : r });
      } catch (e) {
        ctx.registrar(p.name, p.arguments ?? {}, false, f.escopo === "escrever");
        if (!(e instanceof ErroAcao) && !(e instanceof Error)) throw e;
        return resp({ isError: true, content: [{ type: "text", text: `Não deu: ${e.message}` }] });
      }
    }
    default:
      return erro(-32601, `método não suportado: ${msg.method}`);
  }
}

export const NOMES_FERRAMENTAS = Object.fromEntries(Object.entries(FERRAMENTAS).map(([k, f]) => [k, f.escopo]));
