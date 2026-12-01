// Diário: uma nota por dia na KnowledgeBase (Diário/AAAA-MM-DD.md). Abre igual no Obsidian (Daily notes).
import { mesDe, somarMeses, diasDoMes, deData } from "/nucleo/datas.mjs";
import { paraHtml } from "/nucleo/markdown.mjs";
import { esc, cabeca, secao, vazio, diaLongo, nomeMes, diaCurto, nomeDia, ico } from "../ui.js";
import { botaoDitado } from "../ditado.js";
import * as comp from "../componentes.js";

const caminhoDoDia = (dia) => `Diário/${dia}.md`;
const modelo = (dia) => `# ${diaLongo(dia)}\n\n## Como foi o dia\n\n\n## O que eu aprendi\n\n\n## Para amanhã\n\n- [ ] \n`;
const aberto = { dia: null, texto: null, carregando: false };

async function abrir(ctx, dia, existe) {
  if (aberto.dia === dia) return;
  Object.assign(aberto, { dia, texto: null, carregando: existe });
  if (!existe) return;
  try {
    aberto.texto = (await ctx.pedir(`/api/kb/nota?caminho=${encodeURIComponent(caminhoDoDia(dia))}`)).texto;
  } catch {
    aberto.texto = null;
  }
  aberto.carregando = false;
  ctx.redesenhar();
}

export const tela = {
  id: "diario",
  nome: "Diário",
  render(ctx) {
    if (!ctx.kb) {
      ctx.carregarKb().then(ctx.redesenhar);
      return vazio("Abrindo o diário…");
    }
    const dia = ctx.rota[1] && /^\d{4}-\d{2}-\d{2}$/.test(ctx.rota[1]) ? ctx.rota[1] : ctx.hoje();
    const mes = (ctx.cache.diarioMes ??= mesDe(dia));
    const entradas = new Set(ctx.kb.notas.filter((n) => /^Diário\/\d{4}-\d{2}-\d{2}\.md$/.test(n.caminho)).map((n) => n.caminho.slice(7, 17)));
    const existe = entradas.has(dia);
    abrir(ctx, dia, existe);
    const editando = ctx.cache.diarioEditando === dia || !existe;
    const dias = diasDoMes(mes);
    const humorDoDia = new Map(ctx.estado.humor.map((h) => [h.data, h.nivel]));
    const calendario = `
      <div class="cartao-titulo"><span>${nomeMes(mes).replace(/^./, (c) => c.toUpperCase())}</span><div class="direita"><button type="button" class="redondo mini" data-acao="mes" data-n="-1" aria-label="Mês anterior">${ico("chevron-left", 15)}</button><button type="button" class="redondo mini" data-acao="mes" data-n="1" aria-label="Próximo mês">${ico("chevron-right", 15)}</button></div></div>
      <div class="mes-grade pequeno">
        ${["S", "T", "Q", "Q", "S", "S", "D"].map((d) => `<span class="mes-cab">${d}</span>`).join("")}
        ${"<span></span>".repeat((deData(dias[0]).getDay() + 6) % 7)}
        ${dias.map((d) => `<a href="#diario/${d}" class="mes-dia ${d === dia ? "atual" : ""} ${entradas.has(d) ? "tem" : ""}" data-humor="${humorDoDia.get(d) ?? ""}" aria-label="${diaCurto(d)}${entradas.has(d) ? ", com entrada" : ""}">${deData(d).getDate()}</a>`).join("")}
      </div>`;
    const recentes = [...entradas].sort().reverse().slice(0, 8);
    let corpo;
    if (aberto.carregando) corpo = vazio("Abrindo…");
    else if (editando)
      corpo = `<form data-form="dia" class="pilha"><input type="hidden" name="dia" value="${dia}">
        <textarea name="texto" rows="16" class="diario-texto" aria-label="Texto do dia">${esc(aberto.texto ?? modelo(dia))}</textarea>
        <div class="acoes-form"><button class="botao">Salvar</button>${botaoDitado("dia")}${existe ? `<button type="button" class="botao secundario" data-acao="cancelar">Cancelar</button>` : ""}</div></form>`;
    else corpo = `<article class="nota-html">${paraHtml(aberto.texto ?? "", ctx.kb.notas.map((n) => n.caminho))}</article><div class="acoes-form"><button type="button" class="botao" data-acao="editar" data-dia="${dia}">Editar</button><a class="botao secundario" href="#kb/${encodeURIComponent(caminhoDoDia(dia))}">Abrir na KB</a></div>`;
    return `
      ${cabeca("Diário")}
      <div class="grade lateral">
        <aside class="coluna-pilha">
          <a href="#diario/${ctx.hoje()}" class="botao cheio">${ico("pencil", 15)}Escrever hoje</a>
          <section class="cartao">${calendario}</section>
          ${secao(`Últimos dias <span class="conta">${entradas.size}</span>`, recentes.length ? `<ul class="lista compacta">${recentes.map((d) => `<li><a class="titulo" href="#diario/${d}">${nomeDia(d, { weekday: "short", day: "numeric", month: "short" })}</a></li>`).join("")}</ul>` : vazio("Escreva o primeiro."))}
        </aside>
        <section class="cartao">
          <div class="cartao-titulo"><span>${diaLongo(dia).replace(/^./, (c) => c.toUpperCase())}</span></div>
          ${comp.humor(ctx, dia)}
          <div style="height:12px"></div>
          ${corpo}
          <p class="sobre" style="margin-top:12px">As entradas são notas da pasta Diário da KnowledgeBase, as mesmas que abrem no Obsidian.</p>
        </section>
      </div>`;
  },
  acoes: {
    ...comp.acoes,
    mes: (ctx, d) => {
      ctx.cache.diarioMes = somarMeses(ctx.cache.diarioMes, Number(d.n));
      ctx.redesenhar();
    },
    editar: (ctx, d) => {
      ctx.cache.diarioEditando = d.dia;
      ctx.redesenhar();
    },
    cancelar: (ctx) => {
      ctx.cache.diarioEditando = null;
      ctx.redesenhar();
    },
  },
  forms: {
    dia: async (ctx, f) => {
      await ctx.pedir("/api/kb/salvar", { caminho: caminhoDoDia(f.dia), texto: f.texto });
      aberto.texto = f.texto;
      ctx.cache.diarioEditando = null;
      await ctx.carregarKb(true);
      ctx.redesenhar();
      return false;
    },
  },
};
