// Hoje, no desenho da RING: à esquerda a saudação (relógio, nome, Ringo), um aviso e a captura; à direita os quatro
// números do dia em pastel (tarefas, hábitos, foco, água) e "Sua semana"; embaixo o próximo compromisso e as tarefas.
import { somarDias, ultimosDias, agoraHora } from "/nucleo/datas.mjs";
import { eventosDoDia, tarefasDoDia, valeNoDia, tarefaFeitaEm, atrasada } from "/nucleo/vida.mjs";
import { cartoesParaHoje, proximasProvas, formatarMinutos } from "/nucleo/estudos.mjs";
import { esc, diaLongo, vazio, nomeDia, ico } from "../ui.js";
import { ringo, humorDoDia } from "../marca.js";
import * as comp from "../componentes.js";

function saudacao(nome) {
  const h = new Date().getHours();
  const s = h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  return nome ? `${s}, ${esc(nome)}.` : `${s}.`;
}

const pontinhos = (feitos, total) =>
  `<span class="pontinhos" aria-hidden="true">${Array.from({ length: Math.min(8, Math.max(total, 1)) }, (_, i) => `<i class="${i < Math.round((feitos / Math.max(total, 1)) * Math.min(8, Math.max(total, 1))) ? "sim" : ""}"></i>`).join("")}</span>`;

const bloco = (href, icone, rotulo, numero, sub, feitos, total) => `
  <a href="${href}" class="bloco">
    <span class="bloco-topo"><span class="bloco-icone">${ico(icone, 16)}</span>${rotulo}</span>
    <b>${numero}</b>
    <small>${sub}</small>
    ${pontinhos(feitos, total)}
  </a>`;

// Próximo compromisso (hoje ou nos próximos 7 dias) ou, sem nenhum, a próxima tarefa com hora.
function proximo(e, dia) {
  const agora = agoraHora();
  for (let i = 0; i < 8; i++) {
    const d = somarDias(dia, i);
    const ev = eventosDoDia(e.eventos, d).find((x) => (i > 0 || !x.hora || x.hora >= agora) && x.hora);
    if (ev) return { hora: ev.hora, titulo: ev.titulo, quando: i === 0 ? "hoje" : i === 1 ? "amanhã" : nomeDia(d, { weekday: "long" }), local: ev.local };
  }
  const t = tarefasDoDia(e.tarefas, dia, dia).find((x) => x.hora && x.hora >= agora && !tarefaFeitaEm(x, dia));
  return t ? { hora: t.hora, titulo: t.titulo, quando: "hoje" } : null;
}

// "Sua semana": minutos de estudo (ou de foco) nos últimos 7 dias, como o gráfico do Hoje da RING.
function suaSemana(e, dia, modo) {
  const dias = ultimosDias(dia, 7);
  const lista = modo === "foco" ? e.focos : e.sessoes;
  const vals = dias.map((d) => lista.filter((s) => s.data === d).reduce((a, s) => a + s.minutos, 0));
  const total = vals.reduce((a, b) => a + b, 0);
  const max = Math.max(180, ...vals);
  const X = (i) => 8 + (i / 6) * 284;
  const Y = (v) => 110 - (v / max) * 100;
  const marcas = [60, 120, 180].filter((m) => m <= max);
  const linhas = marcas.map((m) => `<line class="grade-linha" x1="0" x2="300" y1="${Y(m)}" y2="${Y(m)}"/>`).join("");
  return `
    <div class="cartao-titulo"><span>Sua semana <span class="conta">${formatarMinutos(total)} no total</span></span>
      <div class="segmentos" role="group"><button type="button" data-acao="semana-modo" data-valor="estudo" aria-pressed="${modo !== "foco"}">Estudo</button><button type="button" data-acao="semana-modo" data-valor="foco" aria-pressed="${modo === "foco"}">Foco</button></div></div>
    <div class="grafico-caixa">
      ${marcas.map((m) => `<span class="marca-y" style="top:${(Y(m) / 120) * 100}%">${m / 60}h</span>`).join("")}
      <svg class="grafico" viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label="Minutos de ${modo === "foco" ? "foco" : "estudo"} por dia">
        ${linhas}
        <polyline class="real" points="${vals.map((v, i) => `${X(i)},${Y(v)}`).join(" ")}"/>
        ${vals.map((v, i) => `<line class="ponto ${i === 6 ? "hoje" : ""}" x1="${X(i)}" y1="${Y(v)}" x2="${X(i)}" y2="${Y(v)}"/>`).join("")}
      </svg>
    </div>
    <div class="eixo">${dias.map((d, i) => (i === 6 ? `<b>${nomeDia(d, { weekday: "short" }).replace(".", "")}</b>` : `<span>${nomeDia(d, { weekday: "short" }).replace(".", "")}</span>`)).join("")}</div>`;
}

// O que os agentes fizeram hoje, numa linha: "Sua IA aprendeu 2 coisas sobre você e criou 1 tarefa".
function faixaIa(ctx, dia) {
  const hoje = (ctx.agentes?.atividade ?? []).filter((a) => a.ok && new Date(a.em).toLocaleDateString("sv") === dia && a.escreveu);
  if (!hoje.length) return [];
  const aprendeu = hoje.filter((a) => a.ferramenta === "lembrar").length;
  const criou = hoje.length - aprendeu;
  const partes = [aprendeu && `aprendeu ${aprendeu} ${aprendeu === 1 ? "coisa" : "coisas"} sobre você`, criou && `fez ${criou} ${criou === 1 ? "mudança" : "mudanças"} no hub`].filter(Boolean);
  return [`<a href="#agentes/${aprendeu ? "memoria" : "atividade"}" class="faixa ia">${ico("bot", 16)} <b>Sua IA</b> ${partes.join(" e ")} hoje.${ico("arrow-up-right", 16)}</a>`];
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
    const habFeitos = habitos.filter((h) => h.feitosEm.includes(dia)).length;
    const focoHoje = e.focos.filter((f) => f.data === dia).reduce((s, f) => s + f.minutos, 0);
    const focoSemana = e.focos.filter((f) => f.data >= somarDias(dia, -6)).reduce((s, f) => s + f.minutos, 0);
    const copos = e.agua.find((a) => a.data === dia)?.copos ?? 0;
    const metaAgua = e.config.metaAgua ?? 8;
    const cartoes = cartoesParaHoje(e.cartoes, dia).length;
    const provas = proximasProvas(e.materias, dia).filter((p) => p.faltam <= 7);
    const prox = proximo(e, dia);
    const atrasadas = e.tarefas.filter((t) => atrasada(t, dia)).length;
    const humor = humorDoDia({ hora: new Date().getHours(), feitas, total: tarefas.length, atrasadas });
    const hora = agoraHora();
    const avisos = [
      ctx.dono && ctx.deck && !ctx.deck.aparelhos.length ? `<a href="#celular" class="faixa"><b>Leve o hub para o celular.</b> Aponte a câmera para o QR code e instale como app.${ico("arrow-up-right", 16)}</a>` : "",
      ...provas.map((p) => `<a href="#estudos/materia/${p.materia.id}" class="faixa alerta"><b>${esc(p.titulo)}</b> de ${esc(p.materia.titulo)} ${p.faltam === 0 ? "é hoje" : p.faltam === 1 ? "é amanhã" : `em ${p.faltam} dias`}.${ico("arrow-up-right", 16)}</a>`),
      ...faixaIa(ctx, dia),
      cartoes ? `<a href="#estudos/revisar" class="faixa"><b>${cartoes} ${cartoes === 1 ? "cartão" : "cartões"} para revisar.</b> Leva poucos minutos.${ico("arrow-up-right", 16)}</a>` : "",
    ].filter(Boolean);
    return `
      <header class="cabeca">
        <div class="titulos"><p class="sobre">${diaLongo(dia)}</p><h1>Hoje</h1></div>
      </header>
      <div class="hoje-grade">
        <div class="coluna-pilha">
          <section class="cartao boas-vindas">
            <div>
              <span class="relogio" id="relogio-hoje">${hora}</span>
              <h2>${saudacao(e.config.nome)}</h2>
              <p>${diaLongo(dia).replace(/^./, (c) => c.toUpperCase())} · ${tarefas.length - feitas} ${tarefas.length - feitas === 1 ? "tarefa" : "tarefas"} para hoje</p>
            </div>
            ${ringo(humor, 112)}
          </section>
          ${avisos.join("")}
          ${comp.campoCaptura()}
        </div>
        <div class="coluna-pilha">
          <div class="blocos">
            ${bloco("#tarefas", "list-checks", "Tarefas", `${feitas}/${tarefas.length}`, tarefas.length - feitas ? `${tarefas.length - feitas} para fazer` : "tudo feito", feitas, tarefas.length)}
            ${bloco("#bemestar", "repeat", "Hábitos", `${habFeitos}/${habitos.length}`, habitos.length - habFeitos ? `faltam ${habitos.length - habFeitos}` : habitos.length ? "todos feitos" : "crie o primeiro", habFeitos, habitos.length)}
            ${bloco("#bemestar", "timer", "Foco", formatarMinutos(focoHoje), `${formatarMinutos(focoSemana)} na semana`, Math.min(focoHoje, 120), 120)}
            ${bloco("#bemestar", "droplet", "Água", `${copos}/${metaAgua}`, `faltam ${Math.max(0, metaAgua - copos)} copos`, copos, metaAgua)}
          </div>
          <section class="cartao">${suaSemana(e, dia, ctx.cache.semanaModo)}</section>
        </div>
      </div>
      <div class="grade lateral" style="margin-top:12px">
        ${prox
          ? `<a href="#agenda" class="proximo"><span class="rotulo">Próximo · ${esc(prox.quando)}</span><b>${prox.hora}</b><span>${esc(prox.titulo)}</span>${prox.local ? `<small>${esc(prox.local)}</small>` : ""}</a>`
          : `<a href="#agenda" class="proximo"><span class="rotulo">Próximo</span><span class="titulo-proximo">Nada marcado.</span><small>A agenda está livre. Marque algo em Agenda.</small></a>`}
        <section class="cartao">
          <div class="cartao-titulo"><span>Tarefas de hoje</span><span class="conta">${feitas} de ${tarefas.length} feitas</span></div>
          <div class="progresso-linha"><i style="--f:${tarefas.length ? feitas / tarefas.length : 0}"></i></div>
          ${tarefas.length ? comp.listaTarefas(tarefas, dia) : vazio("Nada para hoje. Capture algo acima ou planeje o amanhã.")}
        </section>
      </div>`;
  },
  montar() {
    // O relógio da saudação anda sozinho, sem redesenhar a tela.
    clearInterval(tela._relogio);
    tela._relogio = setInterval(() => {
      const el = document.getElementById("relogio-hoje");
      if (el) el.textContent = agoraHora();
      else clearInterval(tela._relogio);
    }, 15_000);
  },
  acoes: {
    ...comp.acoes,
    "semana-modo": (ctx, d) => {
      ctx.cache.semanaModo = d.valor;
      ctx.redesenhar();
    },
  },
  forms: comp.forms,
};
