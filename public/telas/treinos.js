// Treinos: registro com exercícios e séries, plano da semana, meta semanal e recordes (1RM estimado).
import { semanaDe, deData, somarDias } from "/nucleo/datas.mjs";
import { TIPOS_TREINO, nomeDoTreino, recordes, resumoDaSemana, lerSeries, escreverSeries, ultimoParecido, volume } from "/nucleo/corpo.mjs";
import { DIAS_CURTOS } from "/nucleo/vida.mjs";
import { esc, cabeca, secao, vazio, campo, opcoes, diaCurto, nomeDia, ouNada, ico } from "../ui.js";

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

// Semanas seguidas (até a passada, mais a atual se já bateu) em que a meta semanal foi cumprida.
function semanasNaMeta(treinos, dia, meta) {
  if (!meta) return 0;
  let n = 0;
  const atual = resumoDaSemana(treinos, dia, meta);
  if (atual.feitos >= meta) n++;
  for (let i = 1; i < 520; i++) {
    if (resumoDaSemana(treinos, somarDias(dia, -7 * i), meta).feitos >= meta) n++;
    else break;
  }
  return n;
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
    const feitoHoje = e.treinos.find((t) => t.data === dia);
    const historico = [...e.treinos].sort((a, b) => b.data.localeCompare(a.data));
    const rec = recordes(e.treinos).slice(0, 8);
    const rascunho = ctx.cache.treinoRascunho ?? {};
    return `
      ${cabeca("Treinos")}
      <div class="numeros">
        <div><span class="rotulo">Treinos na semana</span><b>${semana.feitos} <small>de ${meta}</small></b></div>
        <div><span class="rotulo">Semanas seguidas na meta</span><b>${semanasNaMeta(e.treinos, dia, meta)}</b></div>
        <div><span class="rotulo">Minutos na semana</span><b>${semana.minutos}</b></div>
        <div><span class="rotulo">Hoje</span><b>${feitoHoje ? esc(feitoHoje.titulo || nomeDoTreino(feitoHoje.tipo)) : hojeNoPlano ? esc(hojeNoPlano.titulo || nomeDoTreino(hojeNoPlano.tipo)) : "Descanso"}</b></div>
      </div>
      <div class="grade lateral-dir">
        <div class="coluna-pilha">
          <section class="cartao">
            <div class="cartao-titulo"><span>Registrar treino</span><div class="direita">${historico.length ? `<button type="button" class="botao secundario mini" data-acao="treino-repetir" data-id="${historico[0].id}">${ico("rotate-ccw", 14)}Repetir o último</button>` : ""}</div></div>
            <form data-form="treino" class="pilha">
              <div class="segmentos" role="radiogroup" aria-label="Tipo">${TIPOS_TREINO.map(([id, nome], i) => `<label><input type="radio" name="tipo" value="${id}" ${(rascunho.tipo ?? hojeNoPlano?.tipo ?? "musculacao") === id ? "checked" : ""} class="visualmente-oculto">${nome}</label>`).join("")}</div>
              <div class="linha-campos">
                ${campo("Nome (opcional)", `<input name="titulo" maxlength="80" placeholder="Treino A, pernas…" value="${esc(rascunho.titulo ?? hojeNoPlano?.titulo ?? "")}">`)}
                ${campo("Dia", `<input type="date" name="data" required value="${dia}">`)}
                ${campo("Minutos", `<input type="number" name="minutos" required min="1" max="600" value="60">`)}
              </div>
              ${campo("Séries", `<textarea name="exercicios" rows="3" placeholder="Supino: 3x10 40\nAgachamento: 12x60, 10x70">${esc(exerciciosEmTexto(rascunho.exercicios))}</textarea>`, "Um exercício por linha: nome, dois pontos e as séries (repetições x carga).")}
              <div class="linha-campos">
                ${campo("Esforço", `<input type="range" name="esforco" min="1" max="5" value="3" style="box-shadow:none;padding:0;accent-color:var(--marinho)">`)}
                ${campo("Notas (opcional)", `<input name="notas" maxlength="2000" placeholder="como foi, dor, o que melhorar…">`)}
              </div>
              <button class="botao cheio">${ico("plus", 15)}Registrar</button>
            </form>
          </section>
          ${secao(
            "Últimos treinos",
            historico.length
              ? `<ul class="lista">${historico.slice(0, 30).map((t) => `<li><span class="tipo-treino" data-tipo="${t.tipo}">${nomeDoTreino(t.tipo)}</span><button type="button" class="texto-linha" data-acao="treino-editar" data-id="${t.id}"><span class="titulo">${esc(t.titulo || nomeDoTreino(t.tipo))}</span><span class="meta"><span>${diaCurto(t.data)}</span><span>${t.minutos} min</span>${t.exercicios.length ? `<span>${t.exercicios.length} exercícios · ${Math.round(volume(t))} kg</span>` : ""}${t.esforco ? `<span>esforço ${t.esforco}/5</span>` : ""}</span></button></li>`).join("")}</ul>`
              : vazio("Registre o primeiro treino."),
          )}
        </div>
        <div class="coluna-pilha">
          <section class="cartao">
            <div class="cartao-titulo"><span>Plano da semana</span><button type="button" class="botao secundario mini" data-acao="plano">${ico("pencil", 13)}Mudar</button></div>
            <ol class="dias-treino" style="justify-content:space-between;margin-bottom:12px">${semanaDe(dia).map((d) => `<li class="${e.treinos.some((t) => t.data === d) ? "feito" : ""} ${d === dia ? "hoje" : ""}"><span>${nomeDia(d, { weekday: "narrow" })}</span><i></i></li>`).join("")}</ol>
            <ul class="lista compacta">${DIAS_CURTOS.map((nome, i) => {
              const p = plano.find((x) => x.dia === i);
              return `<li><span class="rotulo" style="min-width:34px">${nome}</span><span class="titulo">${p ? esc(p.titulo || nomeDoTreino(p.tipo)) : `<span class="sobre">Descanso</span>`}</span>${p ? `<span class="tipo-treino" data-tipo="${p.tipo}">${nomeDoTreino(p.tipo)}</span>` : ""}</li>`;
            }).join("")}</ul>
          </section>
          ${secao("Recordes", rec.length ? `<ul class="lista">${rec.map((r) => `<li><span class="titulo">${esc(r.nome)}</span><span class="data">${r.serie.reps}x${String(r.serie.kg).replace(".", ",")}</span><b>${String(r.umRM).replace(".", ",")} kg</b></li>`).join("")}</ul><p class="sobre">Carga máxima estimada para uma repetição (1RM).</p>` : vazio("Registre séries para ver seus recordes."))}
        </div>
      </div>`;
  },
  acoes: {
    "treino-novo": (ctx) => ctx.folha("Registrar treino", formTreino({}, ctx.hoje())),
    "treino-editar": (ctx, d) => ctx.folha("Treino", formTreino(ctx.estado.treinos.find((t) => t.id === d.id))),
    "treino-repetir": (ctx, d) => {
      const { id, data, ...t } = ctx.estado.treinos.find((x) => x.id === d.id);
      ctx.cache.treinoRascunho = t;
      ctx.redesenhar();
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
    treino: async (ctx, f) => {
      ctx.cache.treinoRascunho = null;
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
