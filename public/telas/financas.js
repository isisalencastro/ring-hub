// Finanças: lançamentos do mês, contas fixas (com parcelas) que entram como previsto, saldo dia a dia e patrimônio.
import { mesDe, somarMeses, diasNoMes } from "/nucleo/datas.mjs";
import { CATEGORIAS, categoriaSugerida, custoFixo, dinheiro, gastosPorCategoria, paraCampo, paraCentavos, parcelaDoMes, previstasDoMes, resumoDoMes, resumoPatrimonio, saldoDiaADia, ultimosMeses, valeNoMes } from "/nucleo/financas.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, diaCurto, nomeMes, barra, ouNada, ico } from "../ui.js";

const ABAS = [
  ["saldos", "Saldos"],
  ["totais", "Totais"],
  ["lancamentos", "Lançamentos"],
  ["contas", "Contas fixas"],
  ["patrimonio", "Patrimônio"],
];

// O semáforo do mês (a faixa de cima das Finanças na RING): olha o pior saldo do mês e o quanto sobra no fim.
const NIVEIS = [
  ["vermelho", "No vermelho"],
  ["apertado", "Apertado"],
  ["atencao", "Atenção"],
  ["tranquila", "Tranquila"],
  ["sobrando", "Sobrando"],
];
function nivelDoMes(r, pontos) {
  const pior = Math.min(...pontos.map((p) => p.saldo));
  const base = Math.max(1, r.entradas + r.aReceber);
  if (pior < 0 || r.previsto < 0) return { nivel: "vermelho", pior };
  const sobra = r.previsto / base;
  return { nivel: sobra < 0.1 ? "apertado" : sobra < 0.25 ? "atencao" : sobra < 0.5 ? "tranquila" : "sobrando", pior };
}
const TIPOS_PAT = [
  ["reserva", "Reserva"],
  ["investimento", "Investimento"],
  ["outro", "Outro bem"],
  ["divida", "Dívida"],
];

const formLancamento = (l = {}, dia) => `
  <form data-form="lancamento" class="pilha">
    ${l.id ? `<input type="hidden" name="id" value="${l.id}">` : ""}
    ${campo("Descrição", `<input name="descricao" required maxlength="80" value="${esc(l.descricao ?? "")}" data-acao="sugerir-categoria">`)}
    <div class="linha-campos">
      ${campo("Valor (R$)", `<input name="valor" required inputmode="decimal" value="${l.valor ? paraCampo(l.valor) : ""}" placeholder="0,00">`)}
      ${campo("Tipo", `<select name="tipo">${opcoes([["saida", "Saiu"], ["entrada", "Entrou"]], l.tipo ?? "saida")}</select>`)}
    </div>
    <div class="linha-campos">
      ${campo("Categoria", `<select name="categoria">${opcoes(CATEGORIAS.map((c) => [c, c]), l.categoria ?? "Outro")}</select>`)}
      ${campo("Data", `<input type="date" name="data" required value="${l.data ?? dia}">`)}
    </div>
    <div class="acoes-form"><button class="botao">${l.id ? "Salvar" : "Lançar"}</button>
    ${l.id ? `<button type="button" class="botao perigo" data-acao="lancamento-apagar" data-id="${l.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

const formConta = (c = {}) => `
  <form data-form="conta" class="pilha">
    ${c.id ? `<input type="hidden" name="id" value="${c.id}">` : ""}
    ${campo("O quê", `<input name="motivo" required maxlength="80" value="${esc(c.motivo ?? "")}" placeholder="Aluguel, salário, faculdade" data-acao="sugerir-categoria">`)}
    <div class="linha-campos">
      ${campo("Valor por mês (R$)", `<input name="valor" required inputmode="decimal" value="${c.valor ? paraCampo(c.valor) : ""}">`)}
      ${campo("Tipo", `<select name="tipo">${opcoes([["saida", "Saída"], ["entrada", "Entrada"]], c.tipo ?? "saida")}</select>`)}
    </div>
    <div class="linha-campos">
      ${campo("Dia do mês", `<input name="dia" type="number" min="1" max="31" value="${c.dia ?? ""}" placeholder="10">`)}
      ${campo("Categoria", `<select name="categoria">${opcoes(CATEGORIAS.map((x) => [x, x]), c.categoria ?? "Outro")}</select>`)}
    </div>
    <div class="linha-campos">
      ${campo("Começa em", `<input name="desde" type="month" value="${c.desde ?? ""}">`)}
      ${campo("Parcelas", `<input name="meses" type="number" min="1" max="600" value="${c.meses ?? ""}" placeholder="sem fim">`, "Vazio = todo mês, sem fim.")}
    </div>
    <div class="acoes-form"><button class="botao">${c.id ? "Salvar" : "Criar conta fixa"}</button>
    ${c.id ? `<button type="button" class="botao secundario" data-acao="conta-ativa" data-id="${c.id}">${c.ativa ? "Pausar" : "Reativar"}</button>
    <button type="button" class="botao perigo" data-acao="conta-apagar" data-id="${c.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

const formPat = (p = {}) => `
  <form data-form="patrimonio" class="pilha">
    ${p.id ? `<input type="hidden" name="id" value="${p.id}">` : ""}
    ${campo("Nome", `<input name="nome" required maxlength="80" value="${esc(p.nome ?? "")}" placeholder="Reserva de emergência, Tesouro, cartão">`)}
    <div class="linha-campos">
      ${campo("Tipo", `<select name="tipo">${opcoes(TIPOS_PAT, p.tipo ?? "reserva")}</select>`)}
      ${campo("Valor hoje (R$)", `<input name="valor" required inputmode="decimal" value="${p.valor != null ? paraCampo(p.valor) : ""}">`)}
    </div>
    <div class="acoes-form"><button class="botao">${p.id ? "Salvar" : "Adicionar"}</button>
    ${p.id ? `<button type="button" class="botao perigo" data-acao="pat-apagar" data-id="${p.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;


function navMes(m) {
  return `<div class="direita"><button type="button" class="redondo mini" data-acao="mes" data-n="-1" aria-label="Mês anterior">${ico("chevron-left", 16)}</button><b class="periodo" style="min-width:150px;text-align:center">${nomeMes(m)}</b><button type="button" class="redondo mini" data-acao="mes" data-n="1" aria-label="Próximo mês">${ico("chevron-right", 16)}</button></div>`;
}

const formRapido = `
    <form data-form="rapido" class="adicionar" style="margin:0">
      <input name="descricao" required maxlength="80" placeholder="Descrição" aria-label="Descrição">
      <input name="valor" required inputmode="decimal" placeholder="0,00" aria-label="Valor" style="width:110px">
      <select name="tipo" aria-label="Entrou ou saiu"><option value="saida">Saiu</option><option value="entrada">Entrou</option></select>
      <button class="botao">${ico("plus", 15)}Lançar</button>
    </form>`;

function saldos(ctx, m) {
  const e = ctx.estado;
  const dia = ctx.hoje();
  const r = resumoDoMes(e.lancamentos, e.contas, m);
  const ref = m === mesDe(dia) ? dia : m < mesDe(dia) ? `${m}-${diasNoMes(m)}` : `${m}-01`;
  const pontos = saldoDiaADia(e.lancamentos, e.contas, m, ref);
  const { nivel, pior } = nivelDoMes(r, pontos);
  const nomeNivel = NIVEIS.find(([n]) => n === nivel)[1];
  const previstas = previstasDoMes(e.contas, e.lancamentos, m);
  let acum = 0;
  const linhas = pontos.map((p, i) => {
    const doDia = e.lancamentos.filter((l) => l.data === p.dia);
    const ent = doDia.filter((l) => l.tipo === "entrada").reduce((s, l) => s + l.valor, 0) + (p.dia >= dia ? previstas.filter((c) => c.tipo === "entrada" && Math.min(c.dia ?? 99, pontos.length) === i + 1).reduce((s, c) => s + c.valor, 0) : 0);
    const sai = doDia.filter((l) => l.tipo === "saida").reduce((s, l) => s + l.valor, 0) + (p.dia >= dia ? previstas.filter((c) => c.tipo === "saida" && Math.min(c.dia ?? 99, pontos.length) === i + 1).reduce((s, c) => s + c.valor, 0) : 0);
    acum = p.saldo;
    return `<tr class="${p.dia === dia ? "hoje" : ""} ${p.dia > dia ? "futuro" : ""}"><td><b>${i + 1}</b></td><td class="${ent ? "entrada-v" : "zero"}">${dinheiro(ent)}</td><td class="${sai ? "" : "zero"}">${dinheiro(sai)}</td><td class="saldo ${acum < 0 ? "negativo" : ""}">${dinheiro(acum)}</td></tr>`;
  });
  return `
    <div class="situacao" data-nivel="${nivel}">
      <span class="farol"></span>
      <div><b>${nomeNivel} · ${dinheiro(r.saldo)} ${m === mesDe(dia) ? "hoje" : "no mês"}</b>
        <p>${nivel === "vermelho" ? `O saldo fica negativo em algum dia (pior: ${dinheiro(pior)}). Segure os gastos ou adiante uma entrada.` : `Fecha o mês com ${dinheiro(r.previsto)} contando o que ainda vai entrar e sair.`}</p></div>
      <div class="escala">${NIVEIS.map(([n, nome]) => `<span class="${n === nivel ? "atual" : ""}">${nome}</span>`).join("")}</div>
    </div>
    <div class="grade lateral-dir">
      <section class="cartao">
        <div class="cartao-titulo"><span>${nomeMes(m).replace(/^./, (c) => c.toUpperCase())}</span><span class="conta">saldo dia a dia</span></div>
        <div class="rolagem"><table class="tabela-saldos"><thead><tr><th>dia</th><th>entradas</th><th>saídas</th><th>saldo</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>
        <p class="sobre">Em cinza, os dias que ainda vão chegar, com as contas fixas no dia delas.</p>
      </section>
      <div class="coluna-pilha">
        ${secao("Lançar", formRapido + `<button type="button" class="link" data-acao="lancamento-novo" data-mes="${m}" style="margin-top:10px">Com data e categoria</button>`)}
        ${secao(
          "Ainda vai entrar ou sair",
          previstas.length
            ? `<ul class="lista">${previstas.map((c) => `<li><button type="button" class="texto-linha" data-acao="conta-editar" data-id="${c.id}"><span class="titulo">${esc(c.motivo)} ${parcelaDoMes(c, m) ? `<small>${parcelaDoMes(c, m)}</small>` : ""}</span><span class="meta">${c.dia ? `dia ${c.dia}` : "no mês"} · ${c.tipo === "saida" ? "−" : "+"}${dinheiro(c.valor)}</span></button><button type="button" class="botao secundario mini" data-acao="pagar" data-id="${c.id}" data-mes="${m}">${c.tipo === "saida" ? "Paguei" : "Recebi"}</button></li>`).join("")}</ul>`
            : vazio("Nenhuma conta fixa pendente neste mês."),
        )}
      </div>
    </div>`;
}

function totais(ctx, m) {
  const e = ctx.estado;
  const r = resumoDoMes(e.lancamentos, e.contas, m);
  const cats = gastosPorCategoria(e.lancamentos, m);
  const maiorCat = Math.max(1, ...cats.map((c) => c.valor));
  const meses = ultimosMeses(m, 6).map((mm) => ({ mm, ...resumoDoMes(e.lancamentos, [], mm) }));
  const maiorMes = Math.max(1, ...meses.flatMap((x) => [x.entradas, x.saidas]));
  return `
    <div class="numeros">
      <div><span class="rotulo">Entrou</span><b class="positivo">${dinheiro(r.entradas)}</b></div>
      <div><span class="rotulo">Saiu</span><b>${dinheiro(r.saidas)}</b></div>
      <div><span class="rotulo">Saldo</span><b class="${r.saldo < 0 ? "negativo" : ""}">${dinheiro(r.saldo)}</b></div>
      <div><span class="rotulo">Previsto no fim</span><b class="${r.previsto < 0 ? "negativo" : ""}">${dinheiro(r.previsto)}</b></div>
    </div>
    <div class="colunas" style="margin-top:0">
      ${secao("Para onde foi", cats.length ? `<ul class="barras">${cats.map((c) => `<li><span>${esc(c.categoria)}</span>${barra(c.valor / maiorCat)}<b>${dinheiro(c.valor)}</b></li>`).join("")}</ul>` : vazio("Sem saídas no mês."))}
      ${secao("Últimos 6 meses", `<ul class="meses-barras">${meses.map((x) => `<li><span>${nomeMes(x.mm).slice(0, 3)}</span><div><i class="ent" style="--f:${x.entradas / maiorMes}"></i><i class="sai" style="--f:${x.saidas / maiorMes}"></i></div><b class="${x.saldo < 0 ? "negativo" : ""}">${dinheiro(x.saldo)}</b></li>`).join("")}</ul><p class="sobre"><span class="legenda ent"></span> entrou <span class="legenda sai"></span> saiu</p>`)}
    </div>`;
}

function lancamentos(ctx, m) {
  const lanc = ctx.estado.lancamentos.filter((l) => mesDe(l.data) === m).sort((a, b) => b.data.localeCompare(a.data));
  return `${secao("Lançar", formRapido)}
    ${secao(
      `Lançamentos <span class="conta">${lanc.length}</span>`,
      lanc.length
        ? `<ul class="lista">${lanc.map((l) => `<li class="lancamento"><button type="button" class="texto-linha" data-acao="lancamento-editar" data-id="${l.id}"><span class="titulo">${esc(l.descricao)}</span><span class="meta"><span>${diaCurto(l.data)}</span>${l.categoria ? `<span class="etiqueta">${esc(l.categoria)}</span>` : ""}</span></button><span class="valor ${l.tipo}">${l.tipo === "saida" ? "−" : "+"}${dinheiro(l.valor)}</span></li>`).join("")}</ul>`
        : vazio("Nada lançado neste mês."),
      `<button type="button" class="botao secundario mini" data-acao="lancamento-novo" data-mes="${m}">${ico("plus", 13)}Detalhado</button>`,
    )}`;
}

function contas(ctx, m) {
  const lista = [...ctx.estado.contas].sort((a, b) => (a.tipo === b.tipo ? (a.dia ?? 32) - (b.dia ?? 32) : a.tipo === "entrada" ? -1 : 1));
  const total = (tipo) => lista.filter((c) => c.tipo === tipo && valeNoMes(c, m)).reduce((s, c) => s + c.valor, 0);
  return `
    <div class="numeros">
      <div><span class="rotulo">entradas fixas por mês</span><b class="">${dinheiro(total("entrada"))}</b></div>
      <div><span class="rotulo">saídas fixas por mês</span><b class="">${dinheiro(total("saida"))}</b></div>
      <div><span class="rotulo">sobra fixa</span><b class="${total("entrada") - total("saida") < 0 ? "negativo" : "positivo"}">${dinheiro(total("entrada") - total("saida"))}</b></div>
    </div>
    <section class="cartao"><div class="cartao-titulo"><span>Contas fixas <span class="conta">${lista.length}</span></span>${botao(`${ico("plus", 14)}Nova conta fixa`, "conta-nova", { class: "botao mini" })}</div>
    ${lista.length ? `<ul class="lista">${lista.map((c) => `<li class="${c.ativa ? "" : "pausada"}"><button type="button" class="texto-linha" data-acao="conta-editar" data-id="${c.id}"><span class="titulo">${esc(c.motivo)}</span><span class="meta">${c.dia ? `<span>dia ${c.dia}</span>` : ""}${c.meses ? `<span>${c.meses} parcelas desde ${c.desde ?? "?"}</span>` : ""}${!c.ativa ? "<span>pausada</span>" : !valeNoMes(c, m) ? "<span>fora deste mês</span>" : ""}${c.categoria ? `<span class="etiqueta">${esc(c.categoria)}</span>` : ""}</span></button><span class="valor ${c.tipo}">${c.tipo === "saida" ? "−" : "+"}${dinheiro(c.valor)}</span></li>`).join("")}</ul>` : vazio("Contas que se repetem todo mês (aluguel, salário, assinaturas, parcelas) entram sozinhas no previsto.")}</section>`;
}

function patrimonio(ctx, m) {
  const itens = ctx.estado.patrimonio;
  const r = resumoPatrimonio(itens);
  const custo = custoFixo(ctx.estado.contas, m);
  const meses = custo ? r.reservas / custo : null;
  return `
    <div class="numeros">
      <div><span class="rotulo">patrimônio líquido</span><b class="${r.liquido < 0 ? "negativo" : "positivo"}">${dinheiro(r.liquido)}</b></div>
      <div><span class="rotulo">reservas + investimentos</span><b class="">${dinheiro(r.reservas + r.investimentos)}</b></div>
      <div><span class="rotulo">dívidas</span><b class="${r.dividas ? "negativo" : ""}">${dinheiro(r.dividas)}</b></div>
      <div><span class="rotulo">a reserva cobre do custo fixo</span><b class="">${meses === null ? "—" : `${meses.toFixed(1).replace(".", ",")} meses`}</b></div>
    </div>
    <div class="subbarra"><div class="direita">${botao(`${ico("plus", 14)}Adicionar`, "pat-novo")}</div></div>
    ${TIPOS_PAT.map(([tipo, nome]) => {
      const doTipo = itens.filter((i) => i.tipo === tipo);
      return doTipo.length ? secao(`${nome} <span class="conta">${dinheiro(doTipo.reduce((a, i) => a + i.valor, 0))}</span>`, `<ul class="lista">${doTipo.map((i) => `<li><button type="button" class="texto-linha" data-acao="pat-editar" data-id="${i.id}"><span class="titulo">${esc(i.nome)}</span></button><span class="valor ${tipo === "divida" ? "saida" : "entrada"}">${dinheiro(i.valor)}</span></li>`).join("")}</ul>`) : "";
    }).join("") || `<section class="cartao">${vazio("Anote o que você tem guardado e o que deve. Atualize o valor quando mudar.")}</section>`}`;
}

export const tela = {
  id: "financas",
  nome: "Finanças",
  render(ctx) {
    const aba = ABAS.some(([a]) => a === ctx.rota[1]) ? ctx.rota[1] : "saldos";
    const m = (ctx.cache.finMes ??= mesDe(ctx.hoje()));
    const telas = { saldos, totais, lancamentos, contas, patrimonio };
    return `${cabeca("Finanças")}
      <div class="subbarra">
        <nav class="segmentos" aria-label="Seções">${ABAS.map(([a, n]) => `<a href="#financas${a === "saldos" ? "" : "/" + a}" ${a === aba ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
        ${aba === "patrimonio" ? "" : navMes(m)}
      </div>
      ${telas[aba](ctx, m)}`;
  },
  acoes: {
    mes: (ctx, d) => {
      ctx.cache.finMes = somarMeses(ctx.cache.finMes, Number(d.n));
      ctx.redesenhar();
    },
    "sugerir-categoria": (ctx, d, el) => {
      const cat = el.form?.querySelector('[name="categoria"]');
      if (cat && cat.value === "Outro") cat.value = categoriaSugerida(el.value);
    },
    pagar: (ctx, d) => {
      const c = ctx.estado.contas.find((x) => x.id === d.id);
      const dia = ctx.hoje();
      const data = mesDe(dia) === d.mes ? dia : `${d.mes}-${String(Math.min(c.dia ?? 1, diasNoMes(d.mes))).padStart(2, "0")}`;
      return ctx.criar("lancamentos", { descricao: c.motivo, valor: c.valor, tipo: c.tipo, data, categoria: c.categoria, conta: c.id });
    },
    "lancamento-novo": (ctx, d) => ctx.folha("Novo lançamento", formLancamento({}, mesDe(ctx.hoje()) === d.mes ? ctx.hoje() : `${d.mes}-01`)),
    "lancamento-editar": (ctx, d) => ctx.folha("Lançamento", formLancamento(ctx.estado.lancamentos.find((l) => l.id === d.id))),
    "lancamento-apagar": async (ctx, d) => (await ctx.apagar("lancamentos", d.id)) && ctx.fecharFolha(),
    "conta-nova": (ctx) => ctx.folha("Nova conta fixa", formConta()),
    "conta-editar": (ctx, d) => ctx.folha("Conta fixa", formConta(ctx.estado.contas.find((c) => c.id === d.id))),
    "conta-ativa": async (ctx, d) => {
      const c = ctx.estado.contas.find((x) => x.id === d.id);
      if (await ctx.mudar("contas", c.id, { ativa: !c.ativa })) ctx.fecharFolha();
    },
    "conta-apagar": async (ctx, d) => (await ctx.apagar("contas", d.id)) && ctx.fecharFolha(),
    "pat-novo": (ctx) => ctx.folha("Patrimônio", formPat()),
    "pat-editar": (ctx, d) => ctx.folha("Patrimônio", formPat(ctx.estado.patrimonio.find((p) => p.id === d.id))),
    "pat-apagar": async (ctx, d) => (await ctx.apagar("patrimonio", d.id)) && ctx.fecharFolha(),
  },
  forms: {
    rapido: (ctx, f) => {
      const valor = paraCentavos(f.valor);
      if (!valor) throw new Error("Valor inválido. Use 12,50");
      const m = ctx.cache.finMes;
      return ctx.criar("lancamentos", { descricao: f.descricao, valor, tipo: f.tipo, data: mesDe(ctx.hoje()) === m ? ctx.hoje() : `${m}-01`, categoria: categoriaSugerida(f.descricao) });
    },
    lancamento: (ctx, f) => {
      const valor = paraCentavos(f.valor);
      if (!valor) throw new Error("Valor inválido. Use 12,50");
      const dados = { descricao: f.descricao, valor, tipo: f.tipo, data: f.data, categoria: f.categoria };
      return f.id ? ctx.mudar("lancamentos", f.id, dados) : ctx.criar("lancamentos", dados);
    },
    conta: (ctx, f) => {
      const valor = paraCentavos(f.valor);
      if (!valor) throw new Error("Valor inválido. Use 12,50");
      const dados = { motivo: f.motivo, valor, tipo: f.tipo, dia: f.dia ? Number(f.dia) : null, categoria: f.categoria, desde: ouNada(f.desde), meses: f.meses ? Number(f.meses) : null };
      if (dados.meses && !dados.desde) dados.desde = mesDe(ctx.hoje());
      return f.id ? ctx.mudar("contas", f.id, dados) : ctx.criar("contas", { ...dados, ativa: true });
    },
    patrimonio: (ctx, f) => {
      const valor = f.valor.trim() === "0" ? 0 : paraCentavos(f.valor);
      if (valor === null) throw new Error("Valor inválido");
      const dados = { nome: f.nome, tipo: f.tipo, valor };
      return f.id ? ctx.mudar("patrimonio", f.id, dados) : ctx.criar("patrimonio", dados);
    },
  },
};
