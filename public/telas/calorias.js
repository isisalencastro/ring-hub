// Calorias: refeições com alimentos e macros. Com a IA ligada, uma foto do prato (ou a descrição) vira a lista de
// alimentos para conferir antes de salvar. A IA só estima; o que vale é o que você salva.
import { agoraHora, somarDias } from "/nucleo/datas.mjs";
import { TIPOS_REFEICAO, nomeDaRefeicao, tipoPelaHora, somarItens, metasDoDia, lerAnalise } from "/nucleo/corpo.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, barra, diaLongo, ouNada, ico } from "../ui.js";

const PROMPT = `Você é nutricionista. Liste os alimentos da refeição com a porção estimada.
Responda SÓ com JSON: {"itens":[{"nome":"Arroz branco","gramas":150,"kcal":195,"proteina":4,"carboidrato":42,"gordura":0.4}]}
Valores por porção, em gramas e kcal. Use nomes em português.`;

const rascunho = { itens: [], foto: null, analisando: false };

function linhaItem(i, idx) {
  return `<li class="item-prato">
    <input name="nome${idx}" value="${esc(i.nome)}" maxlength="80" aria-label="Alimento">
    <input name="gramas${idx}" type="number" min="0" step="1" value="${Math.round(i.gramas)}" aria-label="Gramas" data-acao="gramas" data-i="${idx}"><span>g</span>
    <input name="kcal${idx}" type="number" min="0" value="${Math.round(i.kcal)}" aria-label="kcal"><span>kcal</span>
    <input name="proteina${idx}" type="number" min="0" step="0.1" value="${i.proteina}" aria-label="Proteína (g)"><span>P</span>
    <input name="carboidrato${idx}" type="number" min="0" step="0.1" value="${i.carboidrato}" aria-label="Carboidrato (g)"><span>C</span>
    <input name="gordura${idx}" type="number" min="0" step="0.1" value="${i.gordura}" aria-label="Gordura (g)"><span>G</span>
    <button type="button" class="apagar" data-acao="item-tirar" data-i="${idx}" aria-label="Tirar">${ico("x", 15)}</button>
  </li>`;
}

function formRefeicao(ctx, r = {}) {
  const itens = r.itens ?? rascunho.itens;
  return `<form data-form="refeicao" class="pilha refeicao-form">
    ${r.id ? `<input type="hidden" name="id" value="${r.id}">` : ""}
    <div class="linha-campos">
      ${campo("Refeição", `<select name="tipo">${opcoes(TIPOS_REFEICAO, r.tipo ?? tipoPelaHora(agoraHora()))}</select>`)}
      ${campo("Data", `<input type="date" name="data" value="${r.data ?? ctx.hoje()}">`)}
      ${campo("Hora", `<input type="time" name="hora" value="${r.hora ?? agoraHora()}">`)}
    </div>
    ${r.id ? "" : `<div class="ia-prato">
      ${campo("Descreva ou fotografe o prato", `<textarea name="descricao" rows="2" placeholder="Arroz, feijão, bife acebolado e salada"></textarea>`)}
      <div class="acoes-form">
        <label class="botao secundario">Foto do prato<input type="file" accept="image/*" capture="environment" data-acao="foto" hidden></label>
        <button type="button" class="botao secundario" data-acao="analisar">${rascunho.analisando ? "Analisando…" : "Estimar com IA"}</button>
      </div>
      ${rascunho.foto ? `<img src="${rascunho.foto}" alt="Foto do prato" class="foto-prato">` : ""}
    </div>`}
    <ul class="itens-prato">${itens.map(linhaItem).join("")}</ul>
    <div class="acoes-form"><button type="button" class="botao secundario mini" data-acao="item-mais">+ Alimento</button></div>
    <div class="acoes-form"><button class="botao">${r.id ? "Salvar" : "Salvar refeição"}</button>
    ${r.id ? `<button type="button" class="botao perigo" data-acao="refeicao-apagar" data-id="${r.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;
}

// Lê os itens do formulário aberto (para não perder o que foi digitado ao adicionar ou tirar um).
function itensDoForm(form) {
  const f = new FormData(form);
  const itens = [];
  for (let i = 0; f.has(`nome${i}`); i++) {
    const n = (k) => Math.max(0, Number(f.get(`${k}${i}`)) || 0);
    itens.push({ nome: String(f.get(`nome${i}`)).trim(), gramas: n("gramas"), kcal: n("kcal"), proteina: n("proteina"), carboidrato: n("carboidrato"), gordura: n("gordura") });
  }
  return itens;
}
const redesenharForm = (ctx, form) => {
  const id = form.querySelector('[name="id"]')?.value;
  const r = id ? { ...ctx.estado.refeicoes.find((x) => x.id === id), itens: rascunho.itens } : {};
  const dados = Object.fromEntries(new FormData(form));
  ctx.folha(id ? "Refeição" : "Nova refeição", formRefeicao(ctx, r));
  const novo = document.querySelector('#folha [data-form="refeicao"]');
  for (const k of ["tipo", "data", "hora", "descricao"]) if (dados[k] && novo.elements[k]) novo.elements[k].value = dados[k];
};

// Foto reduzida para ~800 px em JPEG: cabe no pedido e basta para a IA.
async function reduzir(arquivo) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 800 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * escala), height: Math.round(img.height * escala) });
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

export const tela = {
  id: "calorias",
  nome: "Calorias",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.rota[1] && /^\d{4}-\d{2}-\d{2}$/.test(ctx.rota[1]) ? ctx.rota[1] : ctx.hoje();
    const metas = metasDoDia(e.config);
    const doDia = e.refeicoes.filter((r) => r.data === dia).sort((a, b) => a.hora.localeCompare(b.hora));
    const t = somarItens(doDia.flatMap((r) => r.itens));
    const macro = (nome, v, meta) => `<li><span>${nome}</span>${barra(v / meta)}<b>${Math.round(v)} / ${meta} g</b></li>`;
    return `
      ${cabeca("Calorias")}
      <div class="subbarra">
        <a class="redondo mini" href="#calorias/${somarDias(dia, -1)}" aria-label="Dia anterior">${ico("chevron-left", 16)}</a>
        <b class="periodo">${dia === ctx.hoje() ? "Hoje" : diaLongo(dia)}</b>
        <a class="redondo mini" href="#calorias/${somarDias(dia, 1)}" aria-label="Próximo dia">${ico("chevron-right", 16)}</a>
        <div class="direita"><button type="button" class="botao secundario mini" data-acao="metas">Metas</button><button type="button" class="botao" data-acao="refeicao-nova">${ico("plus", 15)}Nova refeição</button></div>
      </div>
      <div class="grade lateral-dir">
        <div class="coluna-pilha">
          ${doDia.length
            ? doDia.map((r) => {
                const s = somarItens(r.itens);
                return secao(`${nomeDaRefeicao(r.tipo)} <span class="conta">${r.hora}</span>`, `<ul class="lista compacta">${r.itens.map((i) => `<li><span class="titulo">${esc(i.nome)} <small>${Math.round(i.gramas)} g</small></span><span class="data">${Math.round(i.kcal)} kcal</span></li>`).join("")}</ul>`, `<span class="sobre">${Math.round(s.kcal)} kcal</span><button type="button" class="redondo mini" data-acao="refeicao-editar" data-id="${r.id}" aria-label="Editar">${ico("pencil", 13)}</button>`);
              }).join("")
            : `<section class="cartao parabens">${ico("utensils", 28)}<h2>Nenhuma refeição neste dia</h2><p class="sobre">Anote o que comeu. Com a IA ligada, dá para descrever ou fotografar o prato.</p>${botao(`${ico("plus", 15)}Nova refeição`, "refeicao-nova")}</section>`}
        </div>
        <section class="cartao">
          <div class="kcal-grande"><b>${Math.round(t.kcal)}</b><span class="sobre">de ${metas.kcal} kcal</span></div>
          ${barra(t.kcal / metas.kcal, "Calorias do dia")}
          <p class="sobre">${t.kcal <= metas.kcal ? `Faltam ${Math.round(metas.kcal - t.kcal)} kcal.` : `Passou ${Math.round(t.kcal - metas.kcal)} kcal.`}</p>
          <ul class="barras macros" style="margin-top:14px">${macro("Proteína", t.proteina, metas.proteina)}${macro("Carboidrato", t.carboidrato, metas.carboidrato)}${macro("Gordura", t.gordura, metas.gordura)}</ul>
        </section>
      </div>`;
  },
  acoes: {
    "refeicao-nova": (ctx) => {
      Object.assign(rascunho, { itens: [], foto: null, analisando: false });
      ctx.folha("Nova refeição", formRefeicao(ctx));
    },
    "refeicao-editar": (ctx, d) => {
      const r = ctx.estado.refeicoes.find((x) => x.id === d.id);
      rascunho.itens = structuredClone(r.itens);
      ctx.folha("Refeição", formRefeicao(ctx, r));
    },
    "refeicao-apagar": async (ctx, d) => (await ctx.apagar("refeicoes", d.id)) && ctx.fecharFolha(),
    "item-mais": (ctx, d, el) => {
      rascunho.itens = [...itensDoForm(el.form), { nome: "", gramas: 100, kcal: 0, proteina: 0, carboidrato: 0, gordura: 0 }];
      redesenharForm(ctx, el.form);
    },
    "item-tirar": (ctx, d, el) => {
      rascunho.itens = itensDoForm(el.form).toSpliced(Number(d.i), 1);
      redesenharForm(ctx, el.form);
    },
    // Mudar os gramas recalcula o resto na mesma proporção.
    gramas: (ctx, d, el) => {
      const i = Number(d.i);
      const antes = rascunho.itens[i];
      if (!antes?.gramas) return;
      const f = Number(el.value) / antes.gramas;
      const form = el.form;
      for (const k of ["kcal", "proteina", "carboidrato", "gordura"]) form.elements[`${k}${i}`].value = Math.round(antes[k] * f * 10) / 10;
      rascunho.itens = itensDoForm(form);
    },
    foto: async (ctx, d, el) => {
      const arquivo = el.files?.[0];
      if (!arquivo) return;
      rascunho.itens = itensDoForm(el.form);
      rascunho.foto = await reduzir(arquivo);
      redesenharForm(ctx, el.form);
    },
    analisar: async (ctx, d, el) => {
      const form = el.form;
      const descricao = form.elements.descricao.value.trim();
      if (!descricao && !rascunho.foto) return ctx.avisar("Escreva o que comeu ou tire uma foto.");
      rascunho.itens = itensDoForm(form);
      rascunho.analisando = true;
      el.textContent = "Analisando…";
      try {
        const { texto } = await ctx.pedir("/api/ia", { sistema: PROMPT, mensagens: [{ papel: "eu", texto: descricao || "O que tem neste prato?" }], imagem: rascunho.foto ?? undefined });
        const itens = lerAnalise(texto);
        if (!itens.length) ctx.avisar("A IA não devolveu alimentos. Tente descrever o prato.");
        rascunho.itens = [...rascunho.itens, ...itens];
      } catch (e) {
        ctx.avisar(e.message);
      }
      rascunho.analisando = false;
      redesenharForm(ctx, form);
    },
    metas: (ctx) => {
      const c = ctx.estado.config;
      const m = metasDoDia(c);
      ctx.folha(
        "Metas do dia",
        `<form data-form="metas" class="pilha">
          ${campo("Calorias (kcal)", `<input type="number" name="metaKcal" min="500" max="10000" value="${m.kcal}">`)}
          <div class="linha-campos">
            ${campo("Proteína (g)", `<input type="number" name="metaProteina" min="0" value="${c.metaProteina ?? ""}" placeholder="${m.proteina}">`)}
            ${campo("Carboidrato (g)", `<input type="number" name="metaCarboidrato" min="0" value="${c.metaCarboidrato ?? ""}" placeholder="${m.carboidrato}">`)}
            ${campo("Gordura (g)", `<input type="number" name="metaGordura" min="0" value="${c.metaGordura ?? ""}" placeholder="${m.gordura}">`)}
          </div>
          <p class="sobre">Macro em branco sai das calorias: 25% proteína, 50% carboidrato, 25% gordura.</p>
          <div class="acoes-form"><button class="botao">Salvar</button></div></form>`,
      );
    },
  },
  forms: {
    refeicao: (ctx, f, form) => {
      const itens = itensDoForm(form).filter((i) => i.nome);
      if (!itens.length) throw new Error("Adicione pelo menos um alimento");
      const dados = { tipo: f.tipo, data: f.data || ctx.hoje(), hora: f.hora || agoraHora(), itens };
      return f.id ? ctx.mudar("refeicoes", f.id, dados) : ctx.criar("refeicoes", dados);
    },
    metas: (ctx, f) => {
      const n = (v) => (v === "" || v === undefined ? null : Number(v));
      return ctx.config({ metaKcal: n(f.metaKcal), metaProteina: n(f.metaProteina), metaCarboidrato: n(f.metaCarboidrato), metaGordura: n(f.metaGordura) });
    },
  },
};
