// Bem-estar: hábitos, foco (pomodoro), água, humor e peso.
import { ultimosDias, somarDias } from "/nucleo/datas.mjs";
import { taxa, maiorSequencia } from "/nucleo/vida.mjs";
import { formatarMinutos } from "/nucleo/estudos.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, diaCurto } from "../ui.js";
import * as comp from "../componentes.js";

function linhaGrafico(pontos, { min, max, rotulo }) {
  if (pontos.length < 2) return pontos.length ? `<p class="sobre">Um registro até agora.</p>` : "";
  const xs = pontos.map((p) => p.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const lo = min ?? Math.min(...pontos.map((p) => p.y));
  const hi = max ?? Math.max(...pontos.map((p) => p.y));
  const X = (x) => ((x - x0) / Math.max(1, x1 - x0)) * 300;
  const Y = (y) => 95 - ((y - lo) / Math.max(0.001, hi - lo)) * 85;
  return `<svg class="grafico" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="${esc(rotulo)}"><polyline class="real" points="${pontos.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}"/>${pontos.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.5" class="ponto"/>`).join("")}</svg>`;
}
const diaNum = (d) => new Date(`${d}T12:00`).getTime() / 86_400_000;

export const tela = {
  id: "bemestar",
  nome: "Bem-estar",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.hoje();
    const mostrarArquivados = ctx.cache.arquivados;
    const habitos = e.habitos.filter((h) => !h.arquivado);
    const arquivados = e.habitos.filter((h) => h.arquivado);
    const focosSemana = e.focos.filter((f) => f.data >= somarDias(dia, -6));
    const minutosSemana = focosSemana.reduce((s, f) => s + f.minutos, 0);
    const focoHoje = e.focos.filter((f) => f.data === dia).reduce((s, f) => s + f.minutos, 0);
    const humor30 = e.humor.filter((h) => h.data >= somarDias(dia, -29)).sort((a, b) => a.data.localeCompare(b.data));
    const pesos = [...e.peso].sort((a, b) => a.data.localeCompare(b.data));
    const pomodoro = e.config.pomodoro ?? 25;
    return `
      ${cabeca("Bem-estar", "", botao("Novo hábito", "habito-novo"))}
      ${secao("Hábitos de hoje", habitos.length ? comp.listaHabitos(habitos, dia) : vazio("Hábitos viram cartões coloridos com a sequência de dias. Toque para marcar o dia."))}
      ${habitos.length ? secao("Como vão os hábitos (30 dias)", `<ul class="barras">${habitos.map((h) => `<li data-cor="${h.cor}"><span>${esc(h.icone ?? "")} ${esc(h.titulo)}</span><div class="barra"><i style="--f:${taxa(h, dia, 30)}"></i></div><b>${Math.round(taxa(h, dia, 30) * 100)}% · recorde ${maiorSequencia(h)}</b></li>`).join("")}</ul>`) : ""}
      ${arquivados.length ? `<p><button type="button" class="link" data-acao="ver-arquivados">${mostrarArquivados ? "Esconder" : "Ver"} ${arquivados.length} arquivados</button></p>${mostrarArquivados ? comp.listaHabitos(arquivados, dia) : ""}` : ""}
      <div class="colunas">
        <div>
          ${secao(
            "Foco",
            `<div class="resumo"><div class="numero"><b>${formatarMinutos(focoHoje)}</b><span>hoje</span></div><div class="numero"><b>${formatarMinutos(minutosSemana)}</b><span>últimos 7 dias</span></div></div>
            ${ctx.foco.atual() ? `<p class="sobre">Um foco está correndo (veja embaixo).</p>` : `<form data-form="foco" class="adicionar"><input name="assunto" maxlength="80" placeholder="No que vai focar?" aria-label="Assunto do foco"><select name="materia" aria-label="Matéria"><option value="">Sem matéria</option>${e.materias.filter((m) => !m.arquivada).map((m) => `<option value="${m.id}">${esc(m.titulo)}</option>`).join("")}</select><input name="minutos" type="number" min="5" max="120" value="${pomodoro}" aria-label="Minutos"><button class="botao">Começar</button></form>`}
            <form data-form="pomodoro" class="adicionar"><label class="campo-inline">Pomodoro <input name="pomodoro" type="number" min="5" max="120" value="${pomodoro}"> min</label><label class="campo-inline">Pausa <input name="pausa" type="number" min="1" max="60" value="${e.config.pausa ?? 5}"> min</label><button class="botao secundario mini">Salvar</button></form>`,
          )}
          ${secao("Água", `${comp.agua(ctx, dia)}<form data-form="meta-agua" class="adicionar"><label class="campo-inline">Meta <input name="metaAgua" type="number" min="1" max="40" value="${e.config.metaAgua ?? 8}"> copos</label><button class="botao secundario mini">Salvar</button></form>`)}
        </div>
        <div>
          ${secao("Humor", `${comp.humor(ctx, dia)}${linhaGrafico(humor30.map((h) => ({ x: diaNum(h.data), y: h.nivel })), { min: 1, max: 5, rotulo: "Humor nos últimos 30 dias" })}`)}
          ${secao(
            "Peso",
            `<form data-form="peso" class="adicionar"><input name="kg" required inputmode="decimal" placeholder="kg" aria-label="Peso em kg"><input name="data" type="date" value="${dia}" aria-label="Dia"><button class="botao secundario">Registrar</button></form>
            ${linhaGrafico(pesos.slice(-60).map((p) => ({ x: diaNum(p.data), y: p.kg })), { rotulo: "Peso" })}
            ${pesos.length ? `<ul class="lista compacta">${pesos.slice(-5).reverse().map((p) => `<li><span class="titulo">${String(p.kg).replace(".", ",")} kg</span><span class="data">${diaCurto(p.data)}</span><button type="button" class="apagar" data-acao="peso-apagar" data-id="${p.id}" aria-label="Apagar">×</button></li>`).join("")}</ul>` : ""}`,
          )}
        </div>
      </div>`;
  },
  acoes: {
    ...comp.acoes,
    "ver-arquivados": (ctx) => {
      ctx.cache.arquivados = !ctx.cache.arquivados;
      ctx.redesenhar();
    },
    "peso-apagar": (ctx, d) => ctx.apagar("peso", d.id),
  },
  forms: {
    ...comp.forms,
    foco: (ctx, f) => {
      ctx.foco.iniciar(Number(f.minutos) || 25, f.materia, f.assunto?.trim());
      ctx.redesenhar();
    },
    pomodoro: (ctx, f) => ctx.config({ pomodoro: Number(f.pomodoro), pausa: Number(f.pausa) }),
    "meta-agua": (ctx, f) => ctx.config({ metaAgua: Number(f.metaAgua) }),
    peso: (ctx, f) => {
      const kg = Number(String(f.kg).replace(",", "."));
      if (!(kg > 0 && kg < 500)) throw new Error("Peso inválido");
      return ctx.criar("peso", { data: f.data || ctx.hoje(), kg });
    },
  },
};
