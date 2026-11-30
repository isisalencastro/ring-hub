// Treinos: registro com exercícios e séries, plano da semana, meta semanal e recordes (1RM estimado).
import { semanaDe, deData } from "/nucleo/datas.mjs";
import { TIPOS_TREINO, nomeDoTreino, recordes, resumoDaSemana, lerSeries, escreverSeries, ultimoParecido, volume } from "/nucleo/corpo.mjs";
import { DIAS_CURTOS } from "/nucleo/vida.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, diaCurto, nomeDia, anel, ouNada } from "../ui.js";

const exerciciosEmTexto = (lista = []) => lista.map((e) => `${e.nome}: ${escreverSeries(e.series)}`).join("\n");
function lerExercicios(texto) {
  return String(texto ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [nome, resto = ""] = l.split(/:(.*)/s);
      return { nome: nome.trim().slice(0, 80), series: lerSeries(resto) };
    })
    .filter((e) => e.nome);
}

const formTreino = (t = {}, dia) => `
  <form data-form="treino" class="pilha">
    ${t.id ? `<input type="hidden" name="id" value="${t.id}">` : ""}
    <div class="linha-campos">
      ${campo("Tipo", `<select name="tipo">${opcoes(TIPOS_TREINO, t.tipo ?? "musculacao")}</select>`)}
      ${campo("Nome", `<input name="titulo" maxlength="80" value="${esc(t.titulo ?? "")}" placeholder="Treino A, corrida leve">`)}
    </div>
    <div class="linha-campos">
      ${campo("Data", `<input type="date" name="data" required value="${t.data ?? dia}">`)}
      ${campo("Minutos", `<input type="number" name="minutos" required min="1" max="600" value="${t.minutos ?? 60}">`)}
      ${campo("Esforço (1 a 5)", `<input type="number" name="esforco" min="1" max="5" value="${t.esforco ?? ""}">`)}
    </div>
    ${campo("Exercícios", `<textarea name="exercicios" rows="5" placeholder="Supino: 3x12 40\nAgachamento: 12x60, 10x70, 8x80">${esc(exerciciosEmTexto(t.exercicios))}</textarea>`, "Um por linha: nome, dois pontos e as séries (repetições x kg).")}
    ${campo("Notas", `<textarea name="notas" rows="2" maxlength="2000">${esc(t.notas ?? "")}</textarea>`)}
    <div class="acoes-form"><button class="botao">${t.id ? "Salvar" : "Registrar treino"}</button>
    ${t.id ? `<button type="button" class="botao perigo" data-acao="treino-apagar" data-id="${t.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

function formPlano(config) {
  const plano = config.planoTreino ?? [];
  return `<form data-form="plano" class="pilha">
    ${campo("Treinos por semana (meta)", `<input type="number" name="meta" min="0" max="14" value="${config.metaTreinosSemana ?? 3}">`)}
    ${DIAS_CURTOS.map((nome, dia) => {
      const p = plano.find((x) => x.dia === dia);
      return `<div class="linha-campos">${campo(nome, `<select name="tipo${dia}">${opcoes(TIPOS_TREINO, p?.tipo, "Descanso")}</select>`)}${campo("Nome", `<input name="titulo${dia}" maxlength="80" value="${esc(p?.titulo ?? "")}" placeholder="Push, pernas…">`)}</div>`;
    }).join("")}
    <div class="acoes-form"><button class="botao">Salvar plano</button></div>
  </form>`;
}

export const tela = {
  id: "treinos",
  nome: "Treinos",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.hoje();
    const meta = e.config.metaTreinosSemana ?? 3;
    const semana = resumoDaSemana(e.treinos, dia, meta);
    const plano = e.config.planoTreino ?? [];
    const hojeNoPlano = plano.find((p) => p.dia === deData(dia).getDay());
    const historico = [...e.treinos].sort((a, b) => b.data.localeCompare(a.data));
    const rec = recordes(e.treinos).slice(0, 8);
    return `
      ${cabeca("Treinos", "", `${botao("Registrar treino", "treino-novo")}${hojeNoPlano ? botaoSec(`Hoje: ${esc(hojeNoPlano.titulo || nomeDoTreino(hojeNoPlano.tipo))}`, "treino-do-plano") : ""}`)}
      <div class="semana-treino">
        ${anel(meta ? semana.feitos / meta : 0, `${semana.feitos} de ${meta} treinos na semana`, 72)}
        <div><b>${semana.feitos} de ${meta} treinos</b><p class="sobre">${semana.minutos} min nesta semana</p></div>
        <ol class="dias-treino">${semanaDe(dia).map((d) => {
          const feito = e.treinos.some((t) => t.data === d);
          const p = plano.find((x) => x.dia === deData(d).getDay());
          return `<li class="${feito ? "feito" : ""} ${d === dia ? "hoje" : ""}" title="${p ? esc(p.titulo || nomeDoTreino(p.tipo)) : "descanso"}"><span>${nomeDia(d, { weekday: "narrow" })}</span><i></i></li>`;
        }).join("")}</ol>
        ${botaoSec("Plano da semana", "plano")}
      </div>
      <div class="colunas">
        ${secao(
          "Histórico",
          historico.length
            ? `<ul class="lista">${historico.slice(0, 40).map((t) => `<li><button type="button" class="tarefa-texto" data-acao="treino-editar" data-id="${t.id}"><span class="titulo">${esc(t.titulo || nomeDoTreino(t.tipo))}</span><span class="meta"><span>${diaCurto(t.data)}</span><span>${t.minutos} min</span>${t.exercicios.length ? `<span>${t.exercicios.length} exercícios · ${Math.round(volume(t))} kg de volume</span>` : ""}${t.esforco ? `<span>esforço ${t.esforco}/5</span>` : ""}</span></button><button type="button" class="botao secundario mini" data-acao="treino-repetir" data-id="${t.id}">Repetir</button></li>`).join("")}</ul>`
            : vazio("Registre o primeiro treino."),
        )}
        ${secao("Recordes (1RM estimado)", rec.length ? `<ul class="lista">${rec.map((r) => `<li><span class="titulo">${esc(r.nome)}</span><span class="data">${diaCurto(r.data)} · ${r.serie.reps}x${r.serie.kg}</span><b>${String(r.umRM).replace(".", ",")} kg</b></li>`).join("")}</ul>` : vazio("Registre exercícios com séries para ver seus recordes."))}
      </div>`;
  },
  acoes: {
    "treino-novo": (ctx) => ctx.folha("Registrar treino", formTreino({}, ctx.hoje())),
    "treino-editar": (ctx, d) => ctx.folha("Treino", formTreino(ctx.estado.treinos.find((t) => t.id === d.id))),
    "treino-repetir": (ctx, d) => {
      const { id, data, ...t } = ctx.estado.treinos.find((x) => x.id === d.id);
      ctx.folha("Registrar treino", formTreino(t, ctx.hoje()));
    },
    "treino-do-plano": (ctx) => {
      const p = (ctx.estado.config.planoTreino ?? []).find((x) => x.dia === new Date().getDay());
      const antes = ultimoParecido(ctx.estado.treinos, p.tipo, p.titulo);
      ctx.folha("Registrar treino", formTreino({ tipo: p.tipo, titulo: p.titulo, minutos: antes?.minutos, exercicios: antes?.exercicios }, ctx.hoje()));
    },
    "treino-apagar": async (ctx, d) => (await ctx.apagar("treinos", d.id)) && ctx.fecharFolha(),
    plano: (ctx) => ctx.folha("Plano da semana", formPlano(ctx.estado.config)),
  },
  forms: {
    treino: (ctx, f) => {
      const dados = { tipo: f.tipo, titulo: ouNada(f.titulo?.trim()), data: f.data, minutos: Number(f.minutos), esforco: f.esforco ? Number(f.esforco) : null, exercicios: lerExercicios(f.exercicios), notas: ouNada(f.notas?.trim()) };
      return f.id ? ctx.mudar("treinos", f.id, dados) : ctx.criar("treinos", dados);
    },
    plano: (ctx, f) =>
      ctx.config({
        metaTreinosSemana: Number(f.meta),
        planoTreino: DIAS_CURTOS.map((_, dia) => (f[`tipo${dia}`] ? { dia, tipo: f[`tipo${dia}`], titulo: f[`titulo${dia}`]?.trim() || undefined } : null)).filter(Boolean),
      }),
  },
};
