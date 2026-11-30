// Metas medidas pelo que já acontece no hub, os pilares da vida e a roda da vida.
import { PILARES_SUGERIDOS, TIPOS_MEDIDA, PERIODOS, progresso } from "/nucleo/metas.mjs";
import { dinheiro, paraCentavos } from "/nucleo/financas.mjs";
import { diasAte } from "/nucleo/datas.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, seletorCor, anel, diaCurto, ouNada, ico } from "../ui.js";

function formMeta(ctx, m = {}) {
  const md = m.medida ?? { tipo: "manual", alvo: 1 };
  const e = ctx.estado;
  const alvo = md.tipo === "economia" ? String(md.alvo / 100).replace(".", ",") : md.alvo ?? "";
  return `
  <form data-form="meta" class="pilha">
    ${m.id ? `<input type="hidden" name="id" value="${m.id}">` : ""}
    ${campo("Meta", `<input name="titulo" required maxlength="200" value="${esc(m.titulo ?? "")}" placeholder="Estudar 5 horas por semana">`)}
    ${campo("Pilar", `<select name="pilar">${opcoes(e.pilares.map((p) => [p.id, p.nome]), m.pilar, "Sem pilar")}</select>`)}
    ${campo("Como medir", `<select name="tipo" data-acao="tipo-medida">${opcoes(TIPOS_MEDIDA, md.tipo)}</select>`)}
    <div class="linha-campos">
      ${campo("Alvo", `<input name="alvo" required inputmode="decimal" value="${esc(alvo)}">`)}
      ${campo("Período", `<select name="periodo">${opcoes(PERIODOS, md.periodo ?? "total")}</select>`)}
    </div>
    <div data-so="manual">${campo("Atual", `<input name="atual" inputmode="decimal" value="${md.atual ?? 0}">`)}${campo("Unidade", `<input name="unidade" maxlength="20" value="${esc(md.unidade ?? "")}" placeholder="livros, km, projetos">`)}</div>
    <div data-so="habito">${campo("Hábito", `<select name="habito">${opcoes(e.habitos.map((h) => [h.id, h.titulo]), md.habito)}</select>`)}</div>
    <div data-so="estudo">${campo("Matéria", `<select name="materia">${opcoes(e.materias.map((x) => [x.id, x.titulo]), md.materia, "Todas")}</select>`, "Alvo em minutos.")}</div>
    <div data-so="tarefas">${campo("Etiqueta", `<input name="etiqueta" maxlength="40" value="${esc(md.etiqueta ?? "")}" placeholder="portfolio">`)}</div>
    <div data-so="economia"><p class="sobre">Alvo em reais. Conta entradas menos saídas no período.</p></div>
    ${campo("Prazo", `<input type="date" name="prazo" value="${m.prazo ?? ""}">`)}
    <div class="acoes-form"><button class="botao">${m.id ? "Salvar" : "Criar meta"}</button>
    ${m.id ? `<button type="button" class="botao secundario" data-acao="meta-concluir" data-id="${m.id}">${m.concluidaEm ? "Reabrir" : "Concluir"}</button>
    <button type="button" class="botao perigo" data-acao="meta-apagar" data-id="${m.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;
}

const mostrarCampos = (form) => {
  const tipo = form.querySelector('[name="tipo"]').value;
  form.querySelectorAll("[data-so]").forEach((el) => (el.hidden = el.dataset.so !== tipo));
};

function cartaoMeta(ctx, m) {
  const p = progresso(m, ctx.estado, ctx.hoje());
  const pilar = ctx.estado.pilares.find((x) => x.id === m.pilar);
  const fmt = (v) => (p.unidade === "R$" ? dinheiro(v) : `${Math.round(v * 10) / 10} ${p.unidade === "vezes" && v === 1 ? "vez" : p.unidade}`);
  const prazo = m.prazo ? diasAte(m.prazo, ctx.hoje()) : null;
  return `<li class="meta-cartao ${m.concluidaEm ? "concluida" : ""}" data-cor="${pilar?.cor ?? "azul"}">
    <button type="button" data-acao="meta-editar" data-id="${m.id}">
      ${anel(p.fracao, m.titulo)}
      <span class="meta-texto"><b>${esc(m.titulo)}</b>
        <span>${p.unidade === "R$" ? `${dinheiro(p.atual)} de ${dinheiro(p.alvo)}` : `${fmt(p.atual)} de ${Math.round(p.alvo * 10) / 10}`} ${m.medida.periodo && m.medida.tipo !== "manual" ? PERIODOS.find(([x]) => x === m.medida.periodo)[1] : ""}</span>
        <span class="meta">${pilar ? `<span class="etiqueta">${esc(pilar.nome)}</span>` : ""}${prazo !== null && !m.concluidaEm ? `<span class="${prazo < 0 ? "atrasada" : ""}">${prazo < 0 ? "prazo passou" : prazo === 0 ? "prazo hoje" : `${prazo} dias`}</span>` : ""}${m.concluidaEm ? `<span>concluída em ${diaCurto(m.concluidaEm)}</span>` : ""}</span>
      </span>
    </button>
    ${m.medida.tipo === "manual" && !m.concluidaEm ? `<div class="meta-mais"><button type="button" class="redondo mini" data-acao="meta-somar" data-id="${m.id}" data-n="-1" aria-label="Menos um">${ico("minus", 14)}</button><button type="button" class="redondo mini" data-acao="meta-somar" data-id="${m.id}" data-n="1" aria-label="Mais um">${ico("plus", 14)}</button></div>` : ""}
  </li>`;
}

function roda(pilares) {
  const n = pilares.length;
  if (n < 3) return vazio("Crie pelo menos 3 pilares para ver a roda.");
  const ponto = (i, r) => [Math.sin((2 * Math.PI * i) / n) * r, -Math.cos((2 * Math.PI * i) / n) * r];
  const poligono = pilares.map((p, i) => ponto(i, ((p.nota ?? 0) / 10) * 90).join(",")).join(" ");
  return `<svg class="roda" viewBox="-130 -120 260 240" role="img" aria-label="Roda da vida">
    ${[2, 4, 6, 8, 10].map((v) => `<polygon class="roda-grade" points="${pilares.map((_, i) => ponto(i, v * 9).join(",")).join(" ")}"/>`).join("")}
    <polygon class="roda-valor" points="${poligono}"/>
    ${pilares.map((p, i) => {
      const [x, y] = ponto(i, 108);
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle">${esc(p.nome)} ${p.nota ?? 0}</text>`;
    }).join("")}
  </svg>`;
}

export const tela = {
  id: "metas",
  nome: "Metas",
  render(ctx) {
    const e = ctx.estado;
    const visao = ctx.rota[1] === "roda" ? "roda" : "metas";
    const abertas = e.metas.filter((m) => !m.concluidaEm);
    const concluidas = e.metas.filter((m) => m.concluidaEm);
    const grupos = [...e.pilares.map((p) => ({ p, metas: abertas.filter((m) => m.pilar === p.id) })), { p: null, metas: abertas.filter((m) => !m.pilar || !e.pilares.some((p) => p.id === m.pilar)) }].filter((g) => g.p || g.metas.length);
    const barra = `<div class="subbarra">
      <nav class="segmentos" aria-label="Visões"><a href="#metas" ${visao === "metas" ? 'aria-current="page"' : ""}>Metas</a><a href="#metas/roda" ${visao === "roda" ? 'aria-current="page"' : ""}>Roda da vida</a></nav>
      <div class="direita"><button type="button" class="botao secundario mini" data-acao="pilares">Pilares</button><button type="button" class="botao" data-acao="meta-nova">${ico("plus", 15)}Nova meta</button></div>
    </div>`;
    if (visao === "roda")
      return `${cabeca("Metas")}${barra}
        <div class="grade lateral-dir">
          <section class="cartao">${roda(e.pilares)}</section>
          ${secao("Notas de 0 a 10", e.pilares.length ? `<ul class="lista">${e.pilares.map((p) => `<li data-cor="${p.cor}"><span class="bolinha"></span><span class="titulo">${esc(p.nome)}</span><input type="number" min="0" max="10" value="${p.nota ?? ""}" data-acao="pilar-nota" data-id="${p.id}" aria-label="Nota de ${esc(p.nome)}" style="width:70px"></li>`).join("")}</ul><p class="sobre">Como você se sente em cada parte da vida hoje. Refaça de tempos em tempos.</p>` : `<p class="sobre">Crie pilares para ver a roda.</p>${botaoSec("Usar os sugeridos", "pilares-sugeridos")}`)}
        </div>`;
    return `${cabeca("Metas")}${barra}
      ${abertas.length || e.pilares.length
        ? `<div class="colunas-pilares">${grupos.map(({ p, metas }) => `<section data-cor="${p?.cor ?? "azul"}"><h2><span class="bolinha"></span>${esc(p?.nome ?? "Sem pilar")} <span class="conta">${metas.length}</span></h2>${metas.length ? metas.map((m) => cartaoMeta(ctx, m)).join("") : `<p class="sobre">Sem metas neste pilar.</p>`}</section>`).join("")}</div>`
        : `<section class="cartao parabens">${ico("target", 30)}<h2>Sua primeira meta</h2><p class="sobre">Uma meta pode se medir sozinha: minutos de estudo, vezes que fez um hábito, tarefas de uma etiqueta, dinheiro que sobrou ou treinos.</p>${botao(`${ico("plus", 15)}Nova meta`, "meta-nova")}</section>`}
      ${concluidas.length ? `<details class="grupo" style="margin-top:18px"><summary>${ico("chevron-down", 16)}Concluídas <span class="conta">${concluidas.length}</span></summary><div class="colunas-pilares"><section>${concluidas.map((m) => cartaoMeta(ctx, m)).join("")}</section></div></details>` : ""}`;
  },
  acoes: {
    "meta-nova": (ctx) => {
      ctx.folha("Nova meta", formMeta(ctx));
      mostrarCampos(document.querySelector('#folha [data-form="meta"]'));
    },
    "meta-editar": (ctx, d) => {
      ctx.folha("Meta", formMeta(ctx, ctx.estado.metas.find((m) => m.id === d.id)));
      mostrarCampos(document.querySelector('#folha [data-form="meta"]'));
    },
    "tipo-medida": (ctx, d, el) => mostrarCampos(el.form),
    "meta-somar": (ctx, d) => {
      const m = ctx.estado.metas.find((x) => x.id === d.id);
      return ctx.mudar("metas", m.id, { medida: { ...m.medida, atual: Math.max(0, (m.medida.atual ?? 0) + Number(d.n)) } });
    },
    "meta-concluir": async (ctx, d) => {
      const m = ctx.estado.metas.find((x) => x.id === d.id);
      if (await ctx.mudar("metas", m.id, { concluidaEm: m.concluidaEm ? null : ctx.hoje() })) ctx.fecharFolha();
    },
    "meta-apagar": async (ctx, d) => (await ctx.apagar("metas", d.id)) && ctx.fecharFolha(),
    pilares: (ctx) => {
      const e = ctx.estado;
      ctx.folha(
        "Pilares da vida",
        `${e.pilares.length ? `<ul class="lista">${e.pilares.map((p) => `<li data-cor="${p.cor}"><span class="bolinha"></span><span class="titulo">${esc(p.nome)}</span>
          <label class="nota-pilar">Nota <input type="number" min="0" max="10" value="${p.nota ?? ""}" data-acao="pilar-nota" data-id="${p.id}" aria-label="Nota de ${esc(p.nome)}"></label>
          <button type="button" class="apagar" data-acao="pilar-apagar" data-id="${p.id}" data-confirmar="?" aria-label="Apagar ${esc(p.nome)}">${ico("x", 15)}</button></li>`).join("")}</ul>` : `<p class="sobre">Pilares agrupam as metas e formam a roda da vida.</p>${botaoSec("Usar os sugeridos", "pilares-sugeridos")}`}
        <form data-form="pilar" class="pilha">${campo("Novo pilar", `<input name="nome" required maxlength="40" placeholder="Carreira">`)}${seletorCor()}<button class="botao">Adicionar</button></form>`,
      );
    },
    "pilares-sugeridos": async (ctx) => {
      await ctx.lote(PILARES_SUGERIDOS.map(([nome, cor]) => ({ tipo: "criar", colecao: "pilares", dados: { nome, cor } })));
      tela.acoes.pilares(ctx);
    },
    "pilar-nota": (ctx, d, el) => ctx.mudar("pilares", d.id, { nota: el.value === "" ? null : Math.max(0, Math.min(10, Math.round(Number(el.value)))) }),
    "pilar-apagar": async (ctx, d) => {
      await ctx.apagar("pilares", d.id);
      tela.acoes.pilares(ctx);
    },
  },
  forms: {
    meta: (ctx, f) => {
      const alvo = f.tipo === "economia" ? paraCentavos(f.alvo) : Number(String(f.alvo).replace(",", "."));
      if (!alvo || alvo <= 0) throw new Error("Alvo precisa ser maior que zero");
      const medida = { tipo: f.tipo, alvo, periodo: f.tipo === "manual" ? undefined : f.periodo };
      if (f.tipo === "manual") Object.assign(medida, { atual: Number(String(f.atual || 0).replace(",", ".")), unidade: ouNada(f.unidade?.trim()) ?? undefined });
      if (f.tipo === "habito") {
        if (!f.habito) throw new Error("Escolha o hábito");
        medida.habito = f.habito;
      }
      if (f.tipo === "estudo" && f.materia) medida.materia = f.materia;
      if (f.tipo === "tarefas") {
        if (!f.etiqueta?.trim()) throw new Error("Escreva a etiqueta");
        medida.etiqueta = f.etiqueta.trim().toLowerCase();
      }
      const dados = { titulo: f.titulo, pilar: ouNada(f.pilar), medida, prazo: ouNada(f.prazo) };
      return f.id ? ctx.mudar("metas", f.id, dados) : ctx.criar("metas", dados);
    },
    pilar: async (ctx, f) => {
      await ctx.criar("pilares", { nome: f.nome, cor: f.cor });
      tela.acoes.pilares(ctx);
      return false;
    },
  },
};
