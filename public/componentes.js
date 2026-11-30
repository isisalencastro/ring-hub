// Peças que aparecem em mais de uma tela (tarefa, hábito, água, humor), com as ações delas.
import { hoje as hojeDe, ultimosDias } from "/nucleo/datas.mjs";
import { alternarHabito, alternarTarefa, atrasada, descreverRecorrencia, sequencia, tarefaFeitaEm, valeNoDia, PRIORIDADES } from "/nucleo/vida.mjs";
import { esc, diaCurto, nomeDia, opcoes, campo, seletorDias, seletorCor, attr, ouNada, numeros, ico } from "./ui.js";
import { corPeloTitulo } from "/nucleo/vida.mjs";
import { interpretar } from "/nucleo/linguagem.mjs";
import { categoriaSugerida } from "/nucleo/financas.mjs";

// A linha de tarefa da RING: círculo, título e, embaixo, prioridade, dia (vermelho se atrasou), hora e etiquetas.
export function linhaTarefa(t, dia = hojeDe()) {
  const feita = tarefaFeitaEm(t, dia);
  const hoje = hojeDe();
  const quando = t.recorrencia
    ? `${ico("repeat", 12)} ${descreverRecorrencia(t.recorrencia)}`
    : t.data
      ? t.data === hoje
        ? "Hoje"
        : nomeDia(t.data, { weekday: "short", day: "numeric", month: "short" }).replace(/^./, (c) => c.toUpperCase()).replace(".,", ",")
      : "";
  return `
    <li class="tarefa ${feita ? "feita" : ""} ${t.andamento ? "andamento" : ""}" data-prioridade="${t.prioridade ?? ""}">
      <button type="button" class="marcador" data-acao="tarefa-alternar" data-id="${t.id}" data-dia="${dia}" aria-pressed="${feita}" aria-label="${feita ? "Desmarcar" : "Concluir"} ${esc(t.titulo)}"></button>
      <button type="button" class="texto-linha" data-acao="tarefa-editar" data-id="${t.id}">
        <span class="titulo">${esc(t.titulo)}</span>
        ${t.prioridade === "alta" || quando || t.etiquetas.length || t.nota || t.origem ? `<span class="meta">
          ${t.prioridade === "alta" ? `<span class="alta">${ico("flag", 12)} Alta</span>` : ""}
          ${quando ? `<span class="${atrasada(t, hoje) ? "atrasada" : ""}" style="display:inline-flex;gap:3px;align-items:center">${quando}</span>` : ""}
          ${t.etiquetas.map((e) => `<span>#${esc(e)}</span>`).join("")}
          ${t.nota ? ico("file-text", 12) : ""}
          ${t.origem ? `<span class="por-ia" title="Criada por ${esc(t.origem)}">${ico("bot", 12)} ${esc(t.origem)}</span>` : ""}
        </span>` : ""}
      </button>
      ${t.hora ? `<span class="hora-tarefa">${t.hora}</span>` : ""}
    </li>`;
}

export const listaTarefas = (tarefas, dia) => `<ul class="lista">${tarefas.map((t) => linhaTarefa(t, dia)).join("")}</ul>`;

export function formTarefa(t = {}, extra = {}) {
  const rec = t.recorrencia?.tipo ?? "";
  return `
  <form data-form="tarefa" class="pilha">
    ${t.id ? `<input type="hidden" name="id" value="${t.id}">` : ""}
    ${campo("Título", `<input name="titulo" required maxlength="200" value="${esc(t.titulo ?? "")}" ${attr({ placeholder: "O que precisa ser feito?" })}>`)}
    <div class="linha-campos">
      ${campo("Data", `<input type="date" name="data" value="${t.data ?? extra.data ?? ""}">`)}
      ${campo("Hora", `<input type="time" name="hora" value="${t.hora ?? ""}">`)}
    </div>
    <div class="linha-campos">
      ${campo("Prioridade", `<select name="prioridade">${opcoes(PRIORIDADES, t.prioridade, "Sem prioridade")}</select>`)}
      ${campo("Tipo", `<select name="escopo">${opcoes([["pessoal", "Pessoal"], ["profissional", "Profissional"]], t.escopo, "Sem tipo")}</select>`)}
    </div>
    ${campo("Etiquetas", `<input name="etiquetas" value="${esc((t.etiquetas ?? []).join(", "))}" placeholder="faculdade, casa, projeto-x">`, "Separe por vírgula.")}
    ${campo("Repetir", `<select name="rec">${opcoes([["diaria", "Todo dia"], ["semanal", "Em dias da semana"], ["mensal", "Todo mês"]], rec, "Não repete")}</select>`)}
    ${campo("Dias (se semanal)", seletorDias(t.recorrencia?.dias ?? []))}
    ${campo("Nota", `<textarea name="nota" rows="3" maxlength="4000">${esc(t.nota ?? "")}</textarea>`)}
    <div class="acoes-form">
      <button class="botao">${t.id ? "Salvar" : "Adicionar"}</button>
      ${t.id ? `<button type="button" class="botao secundario" data-acao="tarefa-andamento" data-id="${t.id}">${t.andamento ? "Tirar de andamento" : "Marcar em andamento"}</button>
      <button type="button" class="botao perigo" data-acao="tarefa-apagar" data-id="${t.id}" data-confirmar="Apagar mesmo?">Apagar</button>` : ""}
    </div>
  </form>`;
}

export function dadosTarefa(f) {
  const recorrencia = f.rec ? { tipo: f.rec, dias: f.rec === "semanal" ? numeros(f.dias) : [], ...(f.rec === "mensal" ? { dia: Number((f.data || hojeDe()).slice(8)) } : {}) } : null;
  if (recorrencia?.tipo === "semanal" && !recorrencia.dias.length) throw new Error("Escolha os dias da semana");
  return {
    titulo: f.titulo,
    data: ouNada(f.data),
    hora: ouNada(f.hora),
    prioridade: ouNada(f.prioridade),
    escopo: ouNada(f.escopo),
    etiquetas: String(f.etiquetas ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean),
    recorrencia,
    nota: ouNada(f.nota?.trim()),
  };
}

export function cartaoHabito(h, dia = hojeDe()) {
  const feito = h.feitosEm.includes(dia);
  const seq = sequencia(h, dia);
  const pontos = ultimosDias(dia, 7).map((d) => `<i class="${h.feitosEm.includes(d) ? "sim" : ""} ${valeNoDia(h, d) ? "" : "folga"}" title="${nomeDia(d, { weekday: "long" })}"></i>`).join("");
  return `
    <li class="habito ${feito ? "feito" : ""}" data-cor="${h.cor}">
      <button type="button" class="habito-corpo" data-acao="habito-marcar" data-id="${h.id}" data-dia="${dia}" aria-pressed="${feito}">
        <span class="emoji" aria-hidden="true">${esc(h.icone || "✓")}</span>
        <span class="nome">${esc(h.titulo)}</span>
        <span class="seq">${seq > 1 ? `${seq} dias seguidos` : seq ? "1 dia" : "comece hoje"}</span>
        <span class="pontos" aria-label="últimos 7 dias">${pontos}</span>
      </button>
      <button type="button" class="habito-editar" data-acao="habito-editar" data-id="${h.id}" aria-label="Editar ${esc(h.titulo)}">${ico("ellipsis", 16)}</button>
    </li>`;
}

export const formHabito = (h = {}) => `
  <form data-form="habito" class="pilha">
    ${h.id ? `<input type="hidden" name="id" value="${h.id}">` : ""}
    <div class="linha-campos">
      ${campo("Emoji", `<input name="icone" maxlength="8" class="campo-emoji" value="${esc(h.icone ?? "")}" placeholder="📚">`)}
      ${campo("Hábito", `<input name="titulo" required maxlength="60" value="${esc(h.titulo ?? "")}" placeholder="Ler 10 páginas">`)}
    </div>
    ${campo("Cor", seletorCor(h.cor))}
    ${campo("Vale nos dias", seletorDias(h.dias ?? []), "Nenhum marcado = todo dia. Dias sem o hábito não quebram a sequência.")}
    <div class="acoes-form">
      <button class="botao">${h.id ? "Salvar" : "Criar hábito"}</button>
      ${h.id ? `<button type="button" class="botao secundario" data-acao="habito-arquivar" data-id="${h.id}">${h.arquivado ? "Desarquivar" : "Arquivar"}</button>
      <button type="button" class="botao perigo" data-acao="habito-apagar" data-id="${h.id}" data-confirmar="Apagar com o histórico?">Apagar</button>` : ""}
    </div>
  </form>`;

const LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];
/** Lista de hábitos do Bem-estar no computador: caixa, emoji e nome, os dias em que vale e a sequência. */
export const checklistHabitos = (habitos, dia = hojeDe()) => `<ul class="checklist">${habitos
  .map((h) => {
    const feito = h.feitosEm.includes(dia);
    const vale = valeNoDia(h, dia);
    const seq = sequencia(h, dia);
    return `<li class="${feito ? "feito" : ""} ${vale ? "" : "folga-dia"}" data-cor="${h.cor}">
      <button type="button" class="caixa" data-acao="habito-marcar" data-id="${h.id}" data-dia="${dia}" aria-pressed="${feito}" aria-label="${esc(h.titulo)}">${ico("check", 13)}</button>
      <button type="button" class="nome-habito" data-acao="habito-editar" data-id="${h.id}">${esc(h.icone ?? "")} ${esc(h.titulo)}</button>
      ${seq > 1 ? `<span class="seq-mini">${ico("flame", 12)}${seq}</span>` : ""}
      ${h.dias.length ? `<span class="dias-letras">${h.dias.map((d) => LETRAS[d]).join("")}</span>` : ""}
    </li>`;
  })
  .join("")}</ul>`;

export const listaHabitos = (habitos, dia) => `<ul class="habitos">${habitos.map((h) => cartaoHabito(h, dia)).join("")}</ul>`;

export function agua(ctx, dia = hojeDe()) {
  const reg = ctx.estado.agua.find((a) => a.data === dia);
  const copos = reg?.copos ?? 0;
  const meta = ctx.estado.config.metaAgua ?? 8;
  return `<div class="agua" aria-label="Água: ${copos} de ${meta} copos">
    <div class="copos">${Array.from({ length: Math.max(meta, copos) }, (_, i) => `<i class="${i < copos ? "cheio" : ""}"></i>`).join("")}</div>
    <span><b>${copos}</b> de ${meta} copos</span>
    <button type="button" class="redondo mini" data-acao="agua" data-delta="-1" data-dia="${dia}" aria-label="Tirar um copo">${ico("minus", 14)}</button>
    <button type="button" class="redondo mini" data-acao="agua" data-delta="1" data-dia="${dia}" aria-label="Mais um copo">${ico("plus", 14)}</button>
  </div>`;
}

export const HUMORES = [
  [1, "Péssimo", "😣"],
  [2, "Ruim", "🙁"],
  [3, "Ok", "😐"],
  [4, "Bem", "🙂"],
  [5, "Ótimo", "😄"],
];
export function humor(ctx, dia = hojeDe()) {
  const reg = ctx.estado.humor.find((h) => h.data === dia);
  return `<div class="humor" role="group" aria-label="Como você está?">
    ${HUMORES.map(([n, nome, emoji]) => `<button type="button" data-acao="humor" data-nivel="${n}" data-dia="${dia}" aria-pressed="${reg?.nivel === n}" title="${nome}"><span aria-hidden="true">${emoji}</span><small>${nome}</small></button>`).join("")}
  </div>`;
}

export const acoes = {
  "tarefa-alternar": (ctx, d) => {
    const t = ctx.estado.tarefas.find((x) => x.id === d.id);
    return t && ctx.mudar("tarefas", t.id, alternarTarefa(t, d.dia || hojeDe()));
  },
  "tarefa-editar": (ctx, d) => {
    const t = ctx.estado.tarefas.find((x) => x.id === d.id);
    if (t) ctx.folha("Tarefa", formTarefa(t));
  },
  "tarefa-nova": (ctx, d) => ctx.folha("Nova tarefa", formTarefa({}, { data: d.data })),
  "tarefa-andamento": async (ctx, d) => {
    const t = ctx.estado.tarefas.find((x) => x.id === d.id);
    if (t && (await ctx.mudar("tarefas", t.id, { andamento: t.andamento ? null : true }))) ctx.fecharFolha();
  },
  "tarefa-apagar": async (ctx, d) => (await ctx.apagar("tarefas", d.id)) && ctx.fecharFolha(),
  "habito-marcar": (ctx, d) => {
    const h = ctx.estado.habitos.find((x) => x.id === d.id);
    return h && ctx.mudar("habitos", h.id, alternarHabito(h, d.dia || hojeDe()));
  },
  "habito-novo": (ctx) => ctx.folha("Novo hábito", formHabito()),
  "habito-editar": (ctx, d) => {
    const h = ctx.estado.habitos.find((x) => x.id === d.id);
    if (h) ctx.folha("Hábito", formHabito(h));
  },
  "habito-arquivar": async (ctx, d) => {
    const h = ctx.estado.habitos.find((x) => x.id === d.id);
    if (h && (await ctx.mudar("habitos", h.id, { arquivado: h.arquivado ? null : true }))) ctx.fecharFolha();
  },
  "habito-apagar": async (ctx, d) => (await ctx.apagar("habitos", d.id)) && ctx.fecharFolha(),
  agua: (ctx, d) => {
    const dia = d.dia || hojeDe();
    const reg = ctx.estado.agua.find((a) => a.data === dia);
    const copos = Math.max(0, Math.min(40, (reg?.copos ?? 0) + Number(d.delta)));
    return reg ? ctx.mudar("agua", reg.id, { copos }) : ctx.criar("agua", { data: dia, copos });
  },
  humor: (ctx, d) => {
    const dia = d.dia || hojeDe();
    const reg = ctx.estado.humor.find((h) => h.data === dia);
    return reg ? ctx.mudar("humor", reg.id, { nivel: Number(d.nivel) }) : ctx.criar("humor", { data: dia, nivel: Number(d.nivel) });
  },
};

export const forms = {
  habito: (ctx, f) => {
    const dados = { titulo: f.titulo, icone: ouNada(f.icone?.trim()) && [...f.icone.trim()].slice(0, 2).join(""), cor: f.cor || corPeloTitulo(f.titulo), dias: numeros(f.dias) };
    if (!dados.icone) dados.icone = null;
    return f.id ? ctx.mudar("habitos", f.id, dados) : ctx.criar("habitos", { ...dados, icone: dados.icone ?? undefined, feitosEm: [] });
  },
  tarefa: (ctx, f) => (f.id ? ctx.mudar("tarefas", f.id, dadosTarefa(f)) : ctx.criar("tarefas", { ...dadosTarefa(f), feita: false })),
};

// ---------- captura em linguagem natural (a da RING) ----------
// "ligar pro banco 15h", "dentista sexta 14:30", "gastei 30 no mercado", "nota: ideia", "treinei 40 min".

const NOMES_TIPO = { tarefa: "Tarefa", evento: "Compromisso", lembrete: "Lembrete", gasto: "Gasto", receita: "Entrada", nota: "Nota", link: "Link salvo", treino: "Treino" };

function descreverCaptura(c) {
  if (!c.titulo && !c.valor) return "";
  const partes = [`<b>${NOMES_TIPO[c.tipo]}</b>`, esc(c.titulo)];
  if (c.data) partes.push(c.data === hojeDe() ? "hoje" : nomeDia(c.data, { weekday: "short", day: "numeric", month: "short" }));
  if (c.hora) partes.push(c.hora);
  if (c.recorrencia) partes.push(descreverRecorrencia({ dias: [], ...c.recorrencia }));
  if (c.valor) partes.push(`R$ ${String(c.valor).replace(".", ",")}`);
  if (c.treino) partes.push(`${c.treino.minutos} min`);
  if (c.prioridade) partes.push("alta");
  return partes.join(" · ") + c.etiquetas.map((e) => ` <span class="etiqueta">#${esc(e)}</span>`).join("");
}

export const campoCaptura = (placeholder = 'Capture qualquer coisa: "ligar pro banco 15h", "gastei 30 no mercado", "nota: ..."') => `
  <form data-form="captura" class="captura">
    <input name="texto" data-captura required autocomplete="off" placeholder='${esc(placeholder)}' aria-label="Capturar">
    <div class="previa-captura" aria-live="polite"></div>
  </form>`;

document.addEventListener("input", (ev) => {
  const campo = ev.target.closest("[data-captura]");
  if (!campo) return;
  const previa = campo.form.querySelector(".previa-captura");
  previa.innerHTML = campo.value.trim() ? descreverCaptura(interpretar(campo.value)) : "";
});

const recDoNucleo = (r) => (r ? { tipo: r.tipo, dias: r.dias ?? [], ...(r.tipo === "mensal" ? { dia: r.dia } : {}) } : null);

/** Grava o que a captura entendeu na coleção certa e devolve o recado para mostrar. */
export async function capturar(ctx, texto) {
  const c = interpretar(texto);
  const dia = hojeDe();
  if (c.tipo === "nota" || c.tipo === "link") {
    const nome = (c.titulo || "Nota").replace(/[\\/:*?"<>|#^[\]]/g, " ").trim().slice(0, 80);
    await ctx.pedir("/api/kb/salvar", { caminho: `Notas rápidas/${dia} ${nome}.md`, texto: `# ${c.titulo}\n\n${c.url ? `${c.url}\n` : ""}`, nova: false });
    await ctx.carregarKb(true).catch(() => {});
    return ctx.avisar(c.tipo === "link" ? "Link salvo em Notas rápidas." : "Nota salva em Notas rápidas.");
  }
  if (c.tipo === "gasto" || c.tipo === "receita") {
    if (!c.valor) throw new Error("Faltou o valor. Ex.: gastei 30 no mercado");
    const descricao = c.titulo || (c.tipo === "gasto" ? "Gasto" : "Entrada");
    return ctx.criar("lancamentos", { descricao, valor: Math.round(c.valor * 100), tipo: c.tipo === "gasto" ? "saida" : "entrada", data: c.data ?? dia, categoria: categoriaSugerida(descricao) });
  }
  if (c.tipo === "treino") {
    return ctx.criar("treinos", { data: c.data ?? dia, tipo: c.treino.tipo, titulo: c.titulo || undefined, minutos: c.treino.minutos, exercicios: [] });
  }
  if (c.tipo === "evento") {
    return ctx.criar("eventos", { titulo: c.titulo, data: c.data ?? dia, hora: c.hora, recorrencia: recDoNucleo(c.recorrencia), excecoes: [] });
  }
  // Tarefa e lembrete: o lembrete é uma tarefa com hora (toca no aparelho aberto).
  return ctx.criar("tarefas", {
    titulo: c.titulo || texto,
    data: c.data ?? (c.recorrencia ? dia : undefined),
    hora: c.hora,
    prioridade: c.prioridade,
    etiquetas: [...c.etiquetas, ...(c.tipo === "lembrete" ? ["lembrete"] : [])],
    recorrencia: recDoNucleo(c.recorrencia),
    feita: false,
  });
}

forms.captura = (ctx, f, form) => {
  const ok = capturar(ctx, f.texto);
  form.querySelector(".previa-captura").innerHTML = "";
  return ok;
};
