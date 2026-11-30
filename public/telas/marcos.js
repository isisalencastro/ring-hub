// Marcos: mapa de calor da atividade, conquistas automáticas e os marcos que você anota (formatura, primeiro emprego…).
import { semanasAte } from "/nucleo/datas.mjs";
import { atividadePorDia, conquistas, totais } from "/nucleo/metas.mjs";
import { esc, cabeca, secao, vazio, botao, campo, diaCurto, nomeDia } from "../ui.js";

const formMarco = (m = {}) => `
  <form data-form="marco" class="pilha">
    ${m.id ? `<input type="hidden" name="id" value="${m.id}">` : ""}
    ${campo("Marco", `<input name="titulo" required maxlength="200" value="${esc(m.titulo ?? "")}" placeholder="Primeiro deploy em produção">`)}
    ${campo("Data", `<input type="date" name="data" required value="${m.data ?? ""}">`)}
    ${campo("Nota", `<textarea name="nota" rows="3" maxlength="2000">${esc(m.nota ?? "")}</textarea>`)}
    <div class="acoes-form"><button class="botao">${m.id ? "Salvar" : "Guardar marco"}</button>
    ${m.id ? `<button type="button" class="botao perigo" data-acao="marco-apagar" data-id="${m.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

export const tela = {
  id: "marcos",
  nome: "Marcos",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.hoje();
    const mapa = atividadePorDia(e);
    const semanas = semanasAte(dia, 26);
    const nivel = (n) => (!n ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4);
    const diasAtivos = semanas.flat().filter((d) => mapa.get(d)).length;
    if (!ctx.kb) ctx.carregarKb().then(ctx.redesenhar);
    const t = totais(e, ctx.kb?.notas.filter((n) => n.caminho.startsWith("Diário/")).length ?? 0);
    t.notas = ctx.kb?.notas.length ?? 0;
    const lista = conquistas(t);
    const marcos = [...e.marcos].sort((a, b) => b.data.localeCompare(a.data));
    return `
      ${cabeca("Marcos", `${diasAtivos} dias ativos nos últimos 6 meses`, botao("Novo marco", "marco-novo"))}
      <div class="mapa-calor" role="img" aria-label="Atividade dos últimos 6 meses">
        ${semanas.map((s) => `<div>${s.map((d) => `<i data-n="${d > dia ? "" : nivel(mapa.get(d))}" title="${nomeDia(d, { day: "numeric", month: "short" })}: ${mapa.get(d) ?? 0}"></i>`).join("")}</div>`).join("")}
      </div>
      <p class="sobre legenda-calor">Menos <i data-n="0"></i><i data-n="1"></i><i data-n="2"></i><i data-n="3"></i><i data-n="4"></i> Mais · tarefas, hábitos, foco, revisões, estudo e treinos</p>
      <div class="colunas">
        ${secao(`Conquistas <span class="conta">${lista.filter((c) => c.feita).length}/${lista.length}</span>`, `<ul class="conquistas">${lista.map((c) => `<li class="${c.feita ? "feita" : ""}"><b>${esc(c.titulo)}</b><span>${esc(c.descricao)}</span></li>`).join("")}</ul>`)}
        ${secao("Linha do tempo", marcos.length ? `<ol class="linha-tempo">${marcos.map((m) => `<li><button type="button" data-acao="marco-editar" data-id="${m.id}"><span class="data">${diaCurto(m.data)} ${m.data.slice(0, 4)}</span><b>${esc(m.titulo)}</b>${m.nota ? `<span>${esc(m.nota)}</span>` : ""}</button></li>`).join("")}</ol>` : vazio("Guarde aqui os momentos que importam: primeiro emprego, projeto publicado, certificado."))}
      </div>`;
  },
  acoes: {
    "marco-novo": (ctx) => ctx.folha("Novo marco", formMarco({ data: ctx.hoje() })),
    "marco-editar": (ctx, d) => ctx.folha("Marco", formMarco(ctx.estado.marcos.find((m) => m.id === d.id))),
    "marco-apagar": async (ctx, d) => (await ctx.apagar("marcos", d.id)) && ctx.fecharFolha(),
  },
  forms: {
    marco: (ctx, f) => {
      const dados = { titulo: f.titulo, data: f.data, nota: f.nota?.trim() || null };
      return f.id ? ctx.mudar("marcos", f.id, dados) : ctx.criar("marcos", { ...dados, nota: dados.nota ?? undefined });
    },
  },
};
