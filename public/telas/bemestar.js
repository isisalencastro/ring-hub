// Bem-estar: hábitos, foco (pomodoro), água, humor e peso.
import { ultimosDias, somarDias } from "/nucleo/datas.mjs";
import { taxa, corPeloTitulo } from "/nucleo/vida.mjs";
import { formatarMinutos } from "/nucleo/estudos.mjs";
import { esc, cabeca, secao, vazio, diaCurto, barra, ico } from "../ui.js";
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
  return `<svg class="grafico" style="height:90px" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="${esc(rotulo)}"><polyline class="real" points="${pontos.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}"/>${pontos.map((p) => `<line x1="${X(p.x)}" y1="${Y(p.y)}" x2="${X(p.x)}" y2="${Y(p.y)}" class="ponto"/>`).join("")}</svg>`;
}
const diaNum = (d) => new Date(`${d}T12:00`).getTime() / 86_400_000;

// O anel do pomodoro: cheio quando parado, esvaziando enquanto o foco corre (o número anda pelo foco.js).
function anelFoco(ctx) {
  const f = ctx.foco.atual();
  const min = ctx.estado.config.pomodoro ?? 25;
  const c = 2 * Math.PI * 86;
  const resta = f ? ctx.foco.restante(f) : min * 60_000;
  const total = f ? f.minutos * 60_000 : min * 60_000;
  return `<div class="foco-anel"><svg viewBox="0 0 184 184"><circle class="fundo-anel" cx="92" cy="92" r="86"/><circle class="valor-anel" id="foco-anel-valor" cx="92" cy="92" r="86" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - resta / total)}" data-total="${total}"/></svg>
    <div><b id="foco-tempo-grande">${ctx.foco.formatar(resta)}</b><small>${f ? (f.pausadoEm ? "Pausado" : esc(f.assunto || "Focando")) : "Pronta"}</small></div></div>`;
}

export const tela = {
  id: "bemestar",
  nome: "Bem-estar",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.rota[1] && /^\d{4}-\d{2}-\d{2}$/.test(ctx.rota[1]) ? ctx.rota[1] : ctx.hoje();
    const habitos = e.habitos.filter((h) => !h.arquivado);
    const arquivados = e.habitos.filter((h) => h.arquivado);
    const focoDia = e.focos.filter((f) => f.data === dia);
    const minutosSemana = e.focos.filter((f) => f.data >= somarDias(ctx.hoje(), -6)).reduce((s, f) => s + f.minutos, 0);
    const humor30 = e.humor.filter((h) => h.data >= somarDias(dia, -29)).sort((a, b) => a.data.localeCompare(b.data));
    const pesos = [...e.peso].sort((a, b) => a.data.localeCompare(b.data));
    const pomodoro = e.config.pomodoro ?? 25;
    const f = ctx.foco.atual();
    const kcal = e.refeicoes.filter((r) => r.data === dia).flatMap((r) => r.itens).reduce((s, i) => s + i.kcal, 0);
    const metaKcal = e.config.metaKcal ?? 2000;
    const ehHoje = dia === ctx.hoje();
    return `
      ${cabeca("Bem-estar")}
      <div class="subbarra">
        <a class="redondo mini" href="#bemestar/${somarDias(dia, -1)}" aria-label="Dia anterior">${ico("chevron-left", 16)}</a>
        <b class="periodo">${ehHoje ? "Hoje" : diaCurto(dia)}</b>
        <a class="redondo mini" href="#bemestar/${somarDias(dia, 1)}" aria-label="Próximo dia">${ico("chevron-right", 16)}</a>
        <div class="direita"><button type="button" class="botao secundario mini" data-acao="habito-novo">${ico("plus", 14)}Novo hábito</button></div>
      </div>
      <div class="grade tres">
        <section class="cartao">
          <div class="cartao-titulo"><span>Foco</span><span class="conta">${formatarMinutos(minutosSemana)} na semana</span></div>
          <div class="foco-grande">
            ${anelFoco(ctx)}
            ${
              f
                ? `<div class="acoes-form">${f.pausadoEm ? `<button type="button" class="botao" data-acao="foco-continuar">${ico("play", 15)}Continuar</button>` : `<button type="button" class="botao" data-acao="foco-pausar">${ico("pause", 15)}Pausar</button>`}<button type="button" class="botao secundario" data-acao="foco-parar" data-confirmar="Parar?">${ico("square", 14)}Parar</button></div>`
                : `<form data-form="foco" class="pilha" style="width:100%">
                    <input name="assunto" maxlength="80" placeholder="No que vai focar?" aria-label="Assunto do foco">
                    <select name="materia" aria-label="Matéria"><option value="">Sem matéria</option>${e.materias.filter((m) => !m.arquivada).map((m) => `<option value="${m.id}">${esc(m.titulo)}</option>`).join("")}</select>
                    <input type="hidden" name="minutos" value="${pomodoro}">
                    <button class="botao">${ico("play", 15)}Focar ${pomodoro} min</button>
                  </form>`
            }
            <small>${focoDia.length ? `${focoDia.length} ${focoDia.length === 1 ? "foco" : "focos"} ${ehHoje ? "hoje" : "neste dia"}, ${formatarMinutos(focoDia.reduce((s, x) => s + x.minutos, 0))}` : `Nenhum foco ${ehHoje ? "hoje" : "neste dia"} ainda`}</small>
          </div>
          <form data-form="pomodoro" class="acoes-form" style="justify-content:center;margin-top:14px"><label class="campo-inline">Foco <input name="pomodoro" type="number" min="5" max="120" value="${pomodoro}"></label><label class="campo-inline">Pausa <input name="pausa" type="number" min="1" max="60" value="${e.config.pausa ?? 5}"></label><button class="botao secundario mini">Salvar</button></form>
        </section>
        <section class="cartao">
          <div class="cartao-titulo"><span>Hábitos</span><span class="conta">${habitos.filter((h) => h.feitosEm.includes(dia)).length} de ${habitos.length}</span></div>
          ${habitos.length ? comp.checklistHabitos(habitos, dia) : vazio("Nenhum hábito ainda.")}
          <form data-form="habito-rapido" class="adicionar"><input name="titulo" maxlength="60" required placeholder="Novo hábito (ex.: ler 20 páginas)" aria-label="Novo hábito"></form>
          ${arquivados.length ? `<p><button type="button" class="link" data-acao="ver-arquivados">${ctx.cache.arquivados ? "Esconder" : "Ver"} ${arquivados.length} arquivados</button></p>${ctx.cache.arquivados ? comp.checklistHabitos(arquivados, dia) : ""}` : ""}
          ${habitos.length ? `<div style="margin-top:16px"><p class="rotulo" style="margin-bottom:10px">Últimos 30 dias</p><ul class="barras">${habitos.map((h) => `<li data-cor="${h.cor}"><span>${esc(h.titulo)}</span>${barra(taxa(h, dia, 30))}<b>${Math.round(taxa(h, dia, 30) * 100)}%</b></li>`).join("")}</ul></div>` : ""}
        </section>
        <div class="coluna-pilha">
          ${secao("Água", comp.agua(ctx, dia))}
          ${secao("Humor", `${comp.humor(ctx, dia)}${linhaGrafico(humor30.map((h) => ({ x: diaNum(h.data), y: h.nivel })), { min: 1, max: 5, rotulo: "Humor nos últimos 30 dias" })}`)}
          ${secao(
            "Peso",
            `<form data-form="peso" class="adicionar" style="margin:0"><input name="kg" required inputmode="decimal" placeholder="kg" aria-label="Peso em kg" style="flex:1"><input type="hidden" name="data" value="${dia}"><button class="botao secundario">Anotar</button></form>
            ${linhaGrafico(pesos.slice(-60).map((p) => ({ x: diaNum(p.data), y: p.kg })), { rotulo: "Peso" })}
            ${pesos.length ? `<p class="sobre">Último: <b>${String(pesos.at(-1).kg).replace(".", ",")} kg</b> em ${diaCurto(pesos.at(-1).data)}</p>` : `<p class="sobre">Anote quando se pesar.</p>`}`,
          )}
          <a href="#calorias" class="cartao" style="text-decoration:none;color:inherit;display:block">
            <div class="cartao-titulo"><span>Calorias</span>${ico("arrow-up-right", 16)}</div>
            <div class="kcal-grande"><b>${Math.round(kcal)}</b><span class="sobre">de ${metaKcal} kcal</span></div>
            ${barra(kcal / metaKcal, "Calorias do dia")}
          </a>
        </div>
      </div>`;
  },
  montar() {
    // O anel e o número grande andam junto com o pomodoro, sem redesenhar.
    clearInterval(tela._t);
    tela._t = setInterval(() => {
      const anel = document.getElementById("foco-anel-valor");
      const n = document.getElementById("foco-tempo-grande");
      const ctx = window.__hub;
      const f = ctx?.foco.atual();
      if (!anel || !n) return clearInterval(tela._t);
      if (!f) return;
      const resta = ctx.foco.restante(f);
      const c = 2 * Math.PI * 86;
      n.textContent = ctx.foco.formatar(resta);
      anel.setAttribute("stroke-dashoffset", String(c * (1 - resta / (f.minutos * 60_000))));
    }, 1000);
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
    "habito-rapido": (ctx, f) => ctx.criar("habitos", { titulo: f.titulo.trim(), cor: corPeloTitulo(f.titulo), dias: [], feitosEm: [] }),
    peso: (ctx, f) => {
      const kg = Number(String(f.kg).replace(",", "."));
      if (!(kg > 0 && kg < 500)) throw new Error("Peso inválido");
      return ctx.criar("peso", { data: f.data || ctx.hoje(), kg });
    },
  },
};
