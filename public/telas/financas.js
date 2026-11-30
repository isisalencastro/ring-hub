// Finanças: lançamentos do mês, contas fixas (com parcelas) que entram como previsto, saldo dia a dia e patrimônio.
import { mesDe, somarMeses, diasNoMes } from "/nucleo/datas.mjs";
import { CATEGORIAS, categoriaSugerida, custoFixo, dinheiro, gastosPorCategoria, paraCampo, paraCentavos, parcelaDoMes, previstasDoMes, resumoDoMes, resumoPatrimonio, saldoDiaADia, ultimosMeses, valeNoMes } from "/nucleo/financas.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, diaCurto, nomeMes, barra, ouNada } from "../ui.js";

const ABAS = [
  ["mes", "Mês"],
  ["contas", "Contas fixas"],
  ["patrimonio", "Patrimônio"],
];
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

function grafico(pontos) {
  if (!pontos.length) return "";
  const vals = pontos.map((p) => p.saldo);
  const min = Math.min(0, ...vals);
  const max = Math.max(1, ...vals);
  const x = (i) => (i / Math.max(1, pontos.length - 1)) * 300;
  const y = (v) => 100 - ((v - min) / (max - min)) * 90 - 5;
  const linha = (lista) => lista.map((p) => `${x(pontos.indexOf(p))},${y(p.saldo)}`).join(" ");
  const real = pontos.filter((p) => !p.previsto);
  const futuro = pontos.filter((p, i) => p.previsto || i === real.length - 1);
  return `<svg class="grafico" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Saldo ao longo do mês">
    <line x1="0" x2="300" y1="${y(0)}" y2="${y(0)}" class="zero"/>
    <polyline points="${linha(real)}" class="real"/>
    <polyline points="${linha(futuro)}" class="previsto"/>
  </svg>`;
}

function mes(ctx, m) {
  const e = ctx.estado;
  const dia = ctx.hoje();
  const r = resumoDoMes(e.lancamentos, e.contas, m);
  const previstas = previstasDoMes(e.contas, e.lancamentos, m);
  const lanc = e.lancamentos.filter((l) => mesDe(l.data) === m).sort((a, b) => b.data.localeCompare(a.data));
  const cats = gastosPorCategoria(e.lancamentos, m);
  const maiorCat = Math.max(1, ...cats.map((c) => c.valor));
  const meses = ultimosMeses(m, 6).map((mm) => ({ mm, ...resumoDoMes(e.lancamentos, [], mm) }));
  const maiorMes = Math.max(1, ...meses.flatMap((x) => [x.entradas, x.saidas]));
  const pontos = saldoDiaADia(e.lancamentos, e.contas, m, m === mesDe(dia) ? dia : m < mesDe(dia) ? `${m}-${diasNoMes(m)}` : `${m}-01`);
  const n = (v, rotulo, classe = "") => `<div class="numero ${classe}"><b>${dinheiro(v)}</b><span>${rotulo}</span></div>`;
  return `
    <div class="navegador">
      <button type="button" class="botao secundario mini" data-acao="mes" data-n="-1" aria-label="Mês anterior">‹</button>
      <b>${nomeMes(m)}</b>
      <button type="button" class="botao secundario mini" data-acao="mes" data-n="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="resumo">
      ${n(r.entradas, "entrou")}${n(r.saidas, "saiu")}${n(r.saldo, "saldo", r.saldo < 0 ? "negativo" : "positivo")}${n(r.previsto, "previsto no fim do mês", r.previsto < 0 ? "negativo" : "")}
    </div>
    <form data-form="rapido" class="adicionar dinheiro-novo">
      <input name="descricao" required maxlength="80" placeholder="Descrição" aria-label="Descrição">
      <input name="valor" required inputmode="decimal" placeholder="0,00" aria-label="Valor">
      <select name="tipo" aria-label="Entrou ou saiu"><option value="saida">Saiu</option><option value="entrada">Entrou</option></select>
      <button class="botao">Lançar</button>
    </form>
    <div class="colunas">
      <div>
        ${secao("Saldo dia a dia", `${grafico(pontos)}<p class="sobre">Linha cheia: o que aconteceu. Tracejada: com as contas que ainda vão entrar e sair.</p>`)}
        ${secao(
          "Ainda vai entrar ou sair",
          previstas.length
            ? `<ul class="lista">${previstas.map((c) => `<li><span class="titulo">${esc(c.motivo)} ${parcelaDoMes(c, m) ? `<small>${parcelaDoMes(c, m)}</small>` : ""}</span><span class="data">${c.dia ? `dia ${c.dia}` : "no mês"}</span><span class="valor ${c.tipo}">${c.tipo === "saida" ? "−" : "+"}${dinheiro(c.valor)}</span><button type="button" class="botao secundario mini" data-acao="pagar" data-id="${c.id}" data-mes="${m}">${c.tipo === "saida" ? "Paguei" : "Recebi"}</button></li>`).join("")}</ul>`
            : vazio("Nenhuma conta fixa pendente neste mês."),
        )}
        ${secao(
          `Lançamentos <span class="conta">${lanc.length}</span>`,
          lanc.length
            ? `<ul class="lista">${lanc.map((l) => `<li class="lancamento"><button type="button" class="tarefa-texto" data-acao="lancamento-editar" data-id="${l.id}"><span class="titulo">${esc(l.descricao)}</span><span class="meta"><span>${diaCurto(l.data)}</span>${l.categoria ? `<span class="etiqueta">${esc(l.categoria)}</span>` : ""}</span></button><span class="valor ${l.tipo}">${l.tipo === "saida" ? "−" : "+"}${dinheiro(l.valor)}</span></li>`).join("")}</ul>`
            : vazio("Nada lançado neste mês."),
          botaoSec("Detalhado", "lancamento-novo", { class: "botao secundario mini", "data-mes": m }),
        )}
      </div>
      <div>
        ${secao("Para onde foi", cats.length ? `<ul class="barras">${cats.map((c) => `<li><span>${esc(c.categoria)}</span>${barra(c.valor / maiorCat)}<b>${dinheiro(c.valor)}</b></li>`).join("")}</ul>` : vazio("Sem saídas no mês."))}
        ${secao("Últimos 6 meses", `<ul class="meses-barras">${meses.map((x) => `<li><span>${nomeMes(x.mm).slice(0, 3)}</span><div><i class="ent" style="--f:${x.entradas / maiorMes}"></i><i class="sai" style="--f:${x.saidas / maiorMes}"></i></div><b class="${x.saldo < 0 ? "negativo" : ""}">${dinheiro(x.saldo)}</b></li>`).join("")}</ul><p class="sobre"><span class="legenda ent"></span> entrou <span class="legenda sai"></span> saiu</p>`)}
      </div>
    </div>`;
}

function contas(ctx, m) {
  const lista = [...ctx.estado.contas].sort((a, b) => (a.tipo === b.tipo ? (a.dia ?? 32) - (b.dia ?? 32) : a.tipo === "entrada" ? -1 : 1));
  const total = (tipo) => lista.filter((c) => c.tipo === tipo && valeNoMes(c, m)).reduce((s, c) => s + c.valor, 0);
  return `
    <div class="resumo">
      <div class="numero"><b>${dinheiro(total("entrada"))}</b><span>entradas fixas por mês</span></div>
      <div class="numero"><b>${dinheiro(total("saida"))}</b><span>saídas fixas por mês</span></div>
      <div class="numero ${total("entrada") - total("saida") < 0 ? "negativo" : "positivo"}"><b>${dinheiro(total("entrada") - total("saida"))}</b><span>sobra fixa</span></div>
    </div>
    <div class="acoes-form">${botao("Nova conta fixa", "conta-nova")}</div>
    ${lista.length ? `<ul class="lista">${lista.map((c) => `<li class="${c.ativa ? "" : "pausada"}"><button type="button" class="tarefa-texto" data-acao="conta-editar" data-id="${c.id}"><span class="titulo">${esc(c.motivo)}</span><span class="meta">${c.dia ? `<span>dia ${c.dia}</span>` : ""}${c.meses ? `<span>${c.meses} parcelas desde ${c.desde ?? "?"}</span>` : ""}${!c.ativa ? "<span>pausada</span>" : !valeNoMes(c, m) ? "<span>fora deste mês</span>" : ""}${c.categoria ? `<span class="etiqueta">${esc(c.categoria)}</span>` : ""}</span></button><span class="valor ${c.tipo}">${c.tipo === "saida" ? "−" : "+"}${dinheiro(c.valor)}</span></li>`).join("")}</ul>` : vazio("Contas que se repetem todo mês (aluguel, salário, assinaturas, parcelas) entram sozinhas no previsto.")}`;
}

function patrimonio(ctx, m) {
  const itens = ctx.estado.patrimonio;
  const r = resumoPatrimonio(itens);
  const custo = custoFixo(ctx.estado.contas, m);
  const meses = custo ? r.reservas / custo : null;
  return `
    <div class="resumo">
      <div class="numero ${r.liquido < 0 ? "negativo" : "positivo"}"><b>${dinheiro(r.liquido)}</b><span>patrimônio líquido</span></div>
      <div class="numero"><b>${dinheiro(r.reservas + r.investimentos)}</b><span>reservas + investimentos</span></div>
      <div class="numero ${r.dividas ? "negativo" : ""}"><b>${dinheiro(r.dividas)}</b><span>dívidas</span></div>
      <div class="numero"><b>${meses === null ? "—" : `${meses.toFixed(1).replace(".", ",")} meses`}</b><span>a reserva cobre do custo fixo</span></div>
    </div>
    <div class="acoes-form">${botao("Adicionar", "pat-novo")}</div>
    ${TIPOS_PAT.map(([tipo, nome]) => {
      const doTipo = itens.filter((i) => i.tipo === tipo);
      return doTipo.length ? secao(nome, `<ul class="lista">${doTipo.map((i) => `<li><button type="button" class="tarefa-texto" data-acao="pat-editar" data-id="${i.id}"><span class="titulo">${esc(i.nome)}</span></button><span class="valor ${tipo === "divida" ? "saida" : "entrada"}">${dinheiro(i.valor)}</span></li>`).join("")}</ul>`) : "";
    }).join("") || vazio("Anote o que você tem guardado e o que deve. Atualize o valor quando mudar.")}`;
}

export const tela = {
  id: "financas",
  nome: "Finanças",
  render(ctx) {
    const aba = ctx.rota[1] ?? "mes";
    const m = (ctx.cache.finMes ??= mesDe(ctx.hoje()));
    const corpo = aba === "contas" ? contas(ctx, m) : aba === "patrimonio" ? patrimonio(ctx, m) : mes(ctx, m);
    return `${cabeca("Finanças")}
      <nav class="abas-internas" aria-label="Seções">${ABAS.map(([a, n]) => `<a href="#financas${a === "mes" ? "" : "/" + a}" ${a === aba ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
      ${corpo}`;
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
