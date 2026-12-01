// Ringo: a IA do hub (opcional). Conversa sabendo do seu dia e, se você pedir, das suas notas. Pode propor ações
// (criar tarefa, compromisso, lançamento…), mas nada acontece sem o seu toque em "Fazer".
import { PASTA_MEMORIA } from "/nucleo/memoria.mjs";
import { mesDe, somarDias } from "/nucleo/datas.mjs";
import { tarefasDoDia, eventosDoDia, valeNoDia } from "/nucleo/vida.mjs";
import { resumoDoMes, dinheiro } from "/nucleo/financas.mjs";
import { proximasProvas, cartoesParaHoje } from "/nucleo/estudos.mjs";
import { progresso } from "/nucleo/metas.mjs";
import { paraHtml } from "/nucleo/markdown.mjs";
import { esc, cabeca, vazio, botaoSec, ico } from "../ui.js";
import { ringo } from "../marca.js";

const CHAVE = "hub:ringo";
const PODE_CRIAR = ["tarefas", "eventos", "lembretes", "lancamentos", "habitos", "cartoes", "marcos", "metas"];
const ler = () => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || "[]");
  } catch {
    return [];
  }
};
const gravar = (m) => {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(m.slice(-40)));
  } catch {}
};
let mensagens = ler();
let pensando = false;
let configIa = null;

function contexto(ctx) {
  const e = ctx.estado;
  const dia = ctx.hoje();
  const linhas = [`Hoje é ${dia} (${new Date().toLocaleDateString("pt-BR", { weekday: "long" })}).`];
  if (e.config.nome) linhas.push(`A pessoa se chama ${e.config.nome}.`);
  const t = tarefasDoDia(e.tarefas, dia, dia);
  linhas.push(`Tarefas de hoje: ${t.map((x) => `${x.titulo}${x.hora ? ` às ${x.hora}` : ""}${x.feita ? " (feita)" : ""}`).join("; ") || "nenhuma"}.`);
  for (let i = 0; i < 7; i++) {
    const d = somarDias(dia, i);
    const ev = eventosDoDia(e.eventos, d);
    if (ev.length) linhas.push(`Agenda ${d}: ${ev.map((x) => `${x.hora ?? "dia todo"} ${x.titulo}`).join("; ")}.`);
  }
  const h = e.habitos.filter((x) => !x.arquivado && valeNoDia(x, dia));
  if (h.length) linhas.push(`Hábitos hoje: ${h.map((x) => `${x.titulo} ${x.feitosEm.includes(dia) ? "feito" : "pendente"}`).join("; ")}.`);
  const r = resumoDoMes(e.lancamentos, e.contas, mesDe(dia));
  linhas.push(`Dinheiro no mês: entrou ${dinheiro(r.entradas)}, saiu ${dinheiro(r.saidas)}, saldo ${dinheiro(r.saldo)}, previsto no fim ${dinheiro(r.previsto)}.`);
  const p = proximasProvas(e.materias, dia).slice(0, 5);
  if (p.length) linhas.push(`Provas: ${p.map((x) => `${x.titulo} de ${x.materia.titulo} em ${x.data}`).join("; ")}.`);
  linhas.push(`Matérias: ${e.materias.map((m) => `${m.titulo} (id ${m.id})`).join("; ") || "nenhuma"}. Cartões para revisar hoje: ${cartoesParaHoje(e.cartoes, dia).length}.`);
  const metas = e.metas.filter((m) => !m.concluidaEm);
  if (metas.length) linhas.push(`Metas: ${metas.map((m) => `${m.titulo} ${Math.round(progresso(m, e, dia).fracao * 100)}%`).join("; ")}.`);
  return linhas.join("\n");
}

const SISTEMA = (ctx, notas, memoria) => `Você é o Ringo, assistente do RING Hub, um hub pessoal. Responda em português do Brasil, curto e direto.
Use o contexto abaixo; não invente dados que não estão nele.

${contexto(ctx)}
${memoria ? `\nO que você já sabe sobre a pessoa (pasta Aprendizados da IA, escrita por ela e pelas IAs):\n${memoria}\n` : ""}
${notas ? `\nTrechos das notas da pessoa (KnowledgeBase):\n${notas}\n` : ""}
Quando aprender algo duradouro sobre a pessoa (preferência, rotina, objetivo), proponha guardar assim, um fato por bloco:
\`\`\`lembrar
{"assunto":"Estudos","fato":"Prefere estudar à noite"}
\`\`\`
Nunca proponha guardar senhas ou segredos.
Quando a pessoa pedir para criar algo, proponha a ação num bloco assim (uma ação por bloco, datas AAAA-MM-DD, valores de dinheiro em centavos):
\`\`\`acao
{"tipo":"criar","colecao":"tarefas","dados":{"titulo":"Estudar React","data":"${ctx.hoje()}","feita":false}}
\`\`\`
Coleções e campos: tarefas {titulo, data?, hora?, feita:false, prioridade? alta|media|baixa, etiquetas?:[]}; eventos {titulo, data, hora?, horaFim?, local?, excecoes:[]};
lembretes {texto, hora, dias:[0-6], ativa:true}; lancamentos {descricao, valor (centavos), tipo entrada|saida, data, categoria?};
habitos {titulo, cor azul|lilas|rosa|coral|ambar|verde|menta|ceu, dias:[], feitosEm:[]}; cartoes {materia (id), frente, verso, revisao:{repeticoes:0,intervalo:0,facilidade:2.5,proxima:"${ctx.hoje()}"}};
marcos {titulo, data, nota?}. A pessoa confirma antes de aplicar: diga "proponho" ou "quer que eu crie", nunca que já criou.`;

/** Separa o texto dos blocos ```acao```. */
function partes(texto) {
  const acoes = [];
  const limpo = texto.replace(/```(acao|lembrar)\s*([\s\S]*?)```/g, (_, tipo, json) => {
    try {
      const a = JSON.parse(json);
      if (tipo === "lembrar" && typeof a?.fato === "string") acoes.push({ tipo: "lembrar", assunto: String(a.assunto || "Geral"), fato: a.fato });
      else if (a?.tipo === "criar" && PODE_CRIAR.includes(a.colecao)) acoes.push(a);
    } catch {}
    return "";
  });
  return { limpo: limpo.trim(), acoes };
}

const descrever = (a) => a.tipo === "lembrar" ? `Lembrar (${a.assunto}): ${a.fato}` : `${{ tarefas: "Tarefa", eventos: "Compromisso", lembretes: "Lembrete", lancamentos: "Lançamento", habitos: "Hábito", cartoes: "Cartão", marcos: "Marco", metas: "Meta" }[a.colecao]}: ${a.dados?.titulo ?? a.dados?.texto ?? a.dados?.descricao ?? a.dados?.frente ?? ""}${a.dados?.data ? ` (${a.dados.data}${a.dados.hora ? ` ${a.dados.hora}` : ""})` : ""}${a.dados?.valor ? ` ${dinheiro(a.dados.valor)}` : ""}`;

// Perfil e fatos aprendidos (pasta Aprendizados da IA), no máximo ~6 mil caracteres.
async function lerMemoria(ctx) {
  const { notas } = await ctx.carregarKb(true).catch(() => ({ notas: [] }));
  const da = notas.filter((n) => n.caminho.startsWith(PASTA_MEMORIA + "/"));
  const textos = await Promise.all(da.map((n) => ctx.pedir(`/api/kb/nota?caminho=${encodeURIComponent(n.caminho)}`).then((x) => x.texto, () => "")));
  return textos.join("\n\n").slice(0, 6000);
}

async function trechosDasNotas(ctx, pergunta) {
  const palavras = pergunta.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? [];
  const achados = new Map();
  for (const p of [...new Set(palavras)].sort((a, b) => b.length - a.length).slice(0, 4))
    for (const a of await ctx.pedir(`/api/kb/busca?q=${encodeURIComponent(p)}`).catch(() => [])) if (!achados.has(a.caminho)) achados.set(a.caminho, a);
  const top = [...achados.values()].slice(0, 4);
  const textos = await Promise.all(top.map((a) => ctx.pedir(`/api/kb/nota?caminho=${encodeURIComponent(a.caminho)}`).then((n) => `### ${a.titulo}\n${n.texto.slice(0, 3000)}`).catch(() => "")));
  return { texto: textos.filter(Boolean).join("\n\n"), fontes: top.map((a) => a.caminho) };
}

export const tela = {
  id: "ringo",
  nome: "Ringo (IA)",
  render(ctx) {
    if (!configIa) {
      ctx.pedir("/api/ia/config").then((c) => ((configIa = c), ctx.redesenhar()), () => {});
      return vazio("Carregando…");
    }
    if (!configIa.ligada)
      return `${cabeca("Ringo")}
        <section class="cartao ringo-vazio">${ringo("dormindo", 110)}<h2>O Ringo está dormindo</h2><p>O hub funciona inteiro sem IA. Se quiser um assistente que conhece seu dia e suas notas, ligue em <a href="#ajustes">Ajustes</a>.</p>
        <p>O jeito mais simples e grátis é o <a href="https://ollama.com" target="_blank" rel="noopener noreferrer">Ollama</a>: instale no computador do hub, rode <code>ollama pull llama3.2</code> e pronto. Nada sai da sua casa.</p><a href="#ajustes" class="botao">${ico("settings", 15)}Ligar nos Ajustes</a></section>`;
    const usarNotas = ctx.cache.ringoNotas ?? true;
    return `
      ${cabeca("Ringo", `${esc(configIa.modelo)}`, mensagens.length ? botaoSec(`${ico("rotate-ccw", 14)}Nova conversa`, "limpar", { "data-confirmar": "Apagar a conversa?" }) : "")}
      <div class="conversa" aria-live="polite">
        ${mensagens.length ? "" : `<div class="ringo-vazio">${ringo("feliz", 104)}<h2>Oi! Sou o Ringo.</h2><p class="sobre">Conheço seu dia e, se você deixar, suas notas. Peço sua confirmação antes de criar qualquer coisa.</p></div><div class="sugestoes">${["Como está meu dia?", "Crie uma tarefa para revisar React amanhã às 19h", "Faça 3 cartões sobre closures em JavaScript", "O que eu anotei sobre Docker?"].map((s) => `<button type="button" data-acao="sugestao" data-texto="${esc(s)}">${esc(s)}</button>`).join("")}</div>`}
        ${mensagens
          .map((m, i) => {
            if (m.papel === "eu") return `<div class="msg eu">${esc(m.texto)}</div>`;
            const { limpo, acoes } = partes(m.texto);
            return `<div class="msg ia">${ringo("calmo", 34)}<div><div class="nota-html">${paraHtml(limpo)}</div>
              ${acoes.map((a, j) => `<div class="proposta"><span>${esc(descrever(a))}</span>${m.feitas?.includes(j) ? "<b>feito</b>" : `<button type="button" class="botao mini" data-acao="fazer" data-i="${i}" data-j="${j}">Fazer</button>`}</div>`).join("")}
              ${m.fontes?.length ? `<p class="fontes">Notas usadas: ${m.fontes.map((c) => `<a href="#kb/${encodeURIComponent(c)}">${esc(c.split("/").pop().replace(/\.md$/, ""))}</a>`).join(", ")}</p>` : ""}</div></div>`;
          })
          .join("")}
        ${pensando ? `<div class="msg ia pensando">${ringo("pensando", 34)}<div>Pensando…</div></div>` : ""}
      </div>
      <form data-form="perguntar" class="perguntar">
        <textarea name="texto" rows="2" required placeholder="Pergunte ou peça algo" aria-label="Mensagem"></textarea>
        <div class="acoes-form"><label class="campo-inline"><input type="checkbox" data-acao="usar-notas" ${usarNotas ? "checked" : ""}> Consultar minhas notas</label><button class="botao" ${pensando ? "disabled" : ""}>${ico("send", 15)}Enviar</button></div>
      </form>`;
  },
  montar(ctx, el) {
    el.querySelector(".conversa")?.lastElementChild?.scrollIntoView({ block: "end" });
    const area = el.querySelector(".perguntar textarea");
    area?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        area.form.requestSubmit();
      }
    });
  },
  acoes: {
    limpar: (ctx) => {
      mensagens = [];
      gravar(mensagens);
      ctx.redesenhar();
    },
    sugestao: (ctx, d) => tela.forms.perguntar(ctx, { texto: d.texto }),
    "usar-notas": (ctx, d, el) => (ctx.cache.ringoNotas = el.checked),
    fazer: async (ctx, d) => {
      const m = mensagens[Number(d.i)];
      const a = partes(m.texto).acoes[Number(d.j)];
      const feito = a.tipo === "lembrar" ? await ctx.pedir("/api/memoria/lembrar", { assunto: a.assunto, fato: a.fato, fonte: "Ringo" }).then(() => true, (e) => (ctx.avisar(e.message), false)) : await ctx.agir(a);
      if (feito) {
        m.feitas = [...(m.feitas ?? []), Number(d.j)];
        gravar(mensagens);
        ctx.redesenhar();
      }
    },
  },
  forms: {
    perguntar: async (ctx, f) => {
      const texto = f.texto?.trim();
      if (!texto || pensando) return false;
      mensagens.push({ papel: "eu", texto });
      pensando = true;
      ctx.redesenhar();
      try {
        const notas = (ctx.cache.ringoNotas ?? true) ? await trechosDasNotas(ctx, texto) : { texto: "", fontes: [] };
        const r = await ctx.pedir("/api/ia", { sistema: SISTEMA(ctx, notas.texto, await lerMemoria(ctx)), mensagens: mensagens.slice(-12).map(({ papel, texto }) => ({ papel, texto })) });
        mensagens.push({ papel: "ia", texto: r.texto, fontes: notas.fontes });
      } catch (e) {
        mensagens.push({ papel: "ia", texto: `Não consegui responder: ${e.message}` });
      }
      pensando = false;
      gravar(mensagens);
      ctx.redesenhar();
    },
  },
};

// A IA pode ter sido ligada nos Ajustes: relê a configuração ao voltar para cá.
addEventListener("hashchange", () => (configIa = null));
