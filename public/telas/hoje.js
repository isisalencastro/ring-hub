import { mesDe } from "/nucleo/datas.mjs";
import { eventosDoDia, tarefasDoDia, valeNoDia, tarefaFeitaEm } from "/nucleo/vida.mjs";
import { cartoesParaHoje, proximasProvas, formatarMinutos } from "/nucleo/estudos.mjs";
import { dinheiro, resumoDoMes } from "/nucleo/financas.mjs";
import { esc, cabeca, diaLongo, secao, vazio, botaoSec } from "../ui.js";
import * as comp from "../componentes.js";

function saudacao(nome) {
  const h = new Date().getHours();
  const s = h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  return nome ? `${s}, ${esc(nome)}` : s;
}

export const tela = {
  id: "hoje",
  nome: "Hoje",
  render(ctx) {
    const e = ctx.estado;
    const dia = ctx.hoje();
    const tarefas = tarefasDoDia(e.tarefas, dia, dia);
    const feitas = tarefas.filter((t) => tarefaFeitaEm(t, dia)).length;
    const habitos = e.habitos.filter((h) => !h.arquivado && valeNoDia(h, dia));
    const eventos = eventosDoDia(e.eventos, dia);
    const cartoes = cartoesParaHoje(e.cartoes, dia).length;
    const mes = resumoDoMes(e.lancamentos, e.contas, mesDe(dia));
    const focoHoje = e.focos.filter((f) => f.data === dia).reduce((s, f) => s + f.minutos, 0);
    const provas = proximasProvas(e.materias, dia).filter((p) => p.faltam <= 14);
    const numero = (href, valor, rotulo, classe = "") => `<a href="${href}" class="numero ${classe}"><b>${valor}</b><span>${rotulo}</span></a>`;
    return `
      ${cabeca(saudacao(e.config.nome), diaLongo(dia), ctx.foco.atual() ? "" : `<button type="button" class="botao" data-acao="foco-iniciar">Começar foco</button>`)}
      <div class="resumo">
        ${numero("#tarefas", `${feitas}/${tarefas.length}`, "tarefas feitas")}
        ${numero("#bemestar", `${habitos.filter((h) => h.feitosEm.includes(dia)).length}/${habitos.length}`, "hábitos")}
        ${numero("#estudos/revisar", cartoes, cartoes === 1 ? "cartão para revisar" : "cartões para revisar")}
        ${numero("#bemestar", formatarMinutos(focoHoje), "de foco hoje")}
        ${numero("#financas", dinheiro(mes.saldo), "saldo do mês", mes.saldo < 0 ? "negativo" : "")}
      </div>
      ${ctx.dono && ctx.deck && !ctx.deck.aparelhos.length ? `<a href="#celular" class="alerta convite"><b>Leve o hub para o celular.</b> Aponte a câmera para o QR code e instale como app.</a>` : ""}
      ${provas.length ? `<div class="alerta">${provas.map((p) => `<a href="#estudos/materia/${p.materia.id}"><b>${esc(p.titulo)}</b> de ${esc(p.materia.titulo)} ${p.faltam === 0 ? "é hoje" : p.faltam === 1 ? "é amanhã" : `em ${p.faltam} dias`}</a>`).join("")}</div>` : ""}
      <div class="colunas">
        <div>
          ${secao("Agenda", eventos.length ? `<ul class="lista">${eventos.map((ev) => `<li class="evento-linha"><span class="hora">${ev.hora ?? "dia todo"}</span><span class="titulo">${esc(ev.titulo)}</span>${ev.local ? `<span class="meta">${esc(ev.local)}</span>` : ""}</li>`).join("")}</ul>` : vazio("Nada marcado para hoje."), `<a href="#agenda" class="link-secao">Agenda</a>`)}
          ${secao(
            "Para fazer",
            `${tarefas.length ? comp.listaTarefas(tarefas, dia) : vazio("Nada para hoje. Aproveite ou planeje o amanhã.")}
             <form data-form="rapida" class="adicionar"><input name="titulo" placeholder="Nova tarefa para hoje" maxlength="200" required aria-label="Nova tarefa para hoje"><button class="botao">Adicionar</button></form>`,
            `<a href="#tarefas" class="link-secao">Todas</a>`,
          )}
        </div>
        <div>
          ${secao("Hábitos", habitos.length ? comp.listaHabitos(habitos, dia) : vazio("Nenhum hábito ainda."), botaoSec("Novo", "habito-novo", { class: "botao secundario mini" }))}
          ${secao("Água", comp.agua(ctx, dia))}
          ${secao("Como você está?", comp.humor(ctx, dia))}
        </div>
      </div>`;
  },
  acoes: comp.acoes,
  forms: {
    ...comp.forms,
    rapida: (ctx, f) => ctx.criar("tarefas", { titulo: f.titulo, data: ctx.hoje(), feita: false }),
  },
};
