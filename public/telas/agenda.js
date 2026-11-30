import { mesDe, somarDias, semanaDe, somarMeses, diasDoMes, deData, segundaDe } from "/nucleo/datas.mjs";
import { eventosDoDia, tarefasDoDia, descreverRecorrencia, DIAS_CURTOS } from "/nucleo/vida.mjs";
import { paraIcs, deIcsTexto } from "/nucleo/ics.mjs";
import { esc, cabeca, secao, vazio, botao, botaoSec, campo, opcoes, seletorDias, nomeDia, nomeMes, ouNada, numeros, ico } from "../ui.js";
import { agoraHora } from "/nucleo/datas.mjs";
import * as comp from "../componentes.js";

function formEvento(ev = {}, dia) {
  return `
  <form data-form="evento" class="pilha">
    ${ev.id ? `<input type="hidden" name="id" value="${ev.id}">` : ""}
    ${campo("Título", `<input name="titulo" required maxlength="200" value="${esc(ev.titulo ?? "")}" placeholder="Consulta, aula, reunião">`)}
    <div class="linha-campos">
      ${campo("Data", `<input type="date" name="data" required value="${ev.data ?? dia}">`)}
      ${campo("Começa", `<input type="time" name="hora" value="${ev.hora ?? ""}">`)}
      ${campo("Termina", `<input type="time" name="horaFim" value="${ev.horaFim ?? ""}">`)}
    </div>
    ${campo("Local", `<input name="local" maxlength="200" value="${esc(ev.local ?? "")}">`)}
    ${campo("Repetir", `<select name="rec">${opcoes([["diaria", "Todo dia"], ["semanal", "Em dias da semana"], ["mensal", "Todo mês"]], ev.recorrencia?.tipo, "Não repete")}</select>`)}
    ${campo("Dias (se semanal)", seletorDias(ev.recorrencia?.dias ?? []))}
    ${campo("Nota", `<textarea name="nota" rows="2" maxlength="2000">${esc(ev.nota ?? "")}</textarea>`)}
    <div class="acoes-form">
      <button class="botao">${ev.id ? "Salvar" : "Marcar"}</button>
      ${ev.id && ev.recorrencia ? `<button type="button" class="botao secundario" data-acao="evento-pular" data-id="${ev.id}" data-dia="${dia}">Tirar só ${nomeDia(dia, { day: "numeric", month: "short" })}</button>` : ""}
      ${ev.id ? `<button type="button" class="botao perigo" data-acao="evento-apagar" data-id="${ev.id}" data-confirmar="Apagar${ev.recorrencia ? " a série" : ""}?">Apagar</button>` : ""}
    </div>
  </form>`;
}

const formLembrete = (l = {}) => `
  <form data-form="lembrete" class="pilha">
    ${l.id ? `<input type="hidden" name="id" value="${l.id}">` : ""}
    ${campo("Lembrar de", `<input name="texto" required maxlength="200" value="${esc(l.texto ?? "")}" placeholder="Tomar remédio, alongar, beber água">`)}
    ${campo("Hora", `<input type="time" name="hora" required value="${l.hora ?? ""}">`)}
    ${campo("Dias", seletorDias(l.dias ?? []), "Nenhum marcado = todo dia.")}
    <div class="acoes-form"><button class="botao">${l.id ? "Salvar" : "Criar lembrete"}</button>
    ${l.id ? `<button type="button" class="botao perigo" data-acao="lembrete-apagar" data-id="${l.id}" data-confirmar="Apagar?">Apagar</button>` : ""}</div>
  </form>`;

function itemEvento(ev, dia) {
  return `<li class="evento-linha"><button type="button" data-acao="evento-editar" data-id="${ev.id}" data-dia="${dia}">
    <span class="hora">${ev.hora ? `${ev.hora}${ev.horaFim ? `–${ev.horaFim}` : ""}` : "dia todo"}</span>
    <span class="titulo">${esc(ev.titulo)}</span>
    <span class="meta">${[ev.local, descreverRecorrencia(ev.recorrencia)].filter(Boolean).map(esc).join(" · ")}</span>
  </button></li>`;
}

const emHoras = (h) => Number(h.slice(0, 2)) + Number(h.slice(3)) / 60;

// Semana em grade de horas (a da RING): compromissos com hora viram blocos na altura certa; sem hora vão para a faixa
// "dia todo"; tarefas com hora aparecem como blocos brancos; a linha preta marca agora.
function semana(ctx, base) {
  const dias = semanaDe(base);
  const dia = ctx.hoje();
  const doDia = dias.map((d) => ({
    d,
    eventos: eventosDoDia(ctx.estado.eventos, d),
    tarefas: tarefasDoDia(ctx.estado.tarefas, d, dia).filter((t) => t.hora && (t.data === d || t.recorrencia)),
  }));
  const horasUsadas = doDia.flatMap((x) => [...x.eventos.filter((e) => e.hora).map((e) => emHoras(e.hora)), ...x.tarefas.map((t) => emHoras(t.hora))]);
  const h0 = Math.max(0, Math.min(7, ...horasUsadas.map(Math.floor)));
  const h1 = Math.min(24, Math.max(22, ...horasUsadas.map((h) => Math.ceil(h + 1))));
  const agora = emHoras(agoraHora());
  return `<div class="rolagem-agenda"><div class="agenda-grade" style="--h0:${h0};--horas:${h1 - h0}">
    <div class="cab-vazio"></div>
    ${doDia.map(({ d }) => `<button type="button" class="cab-dia ${d === dia ? "hoje" : ""}" data-acao="evento-novo" data-dia="${d}" title="Marcar neste dia">${deData(d).getDate()} · ${nomeDia(d, { weekday: "short" }).replace(".", "")}</button>`).join("")}
    <div class="rot-dia-todo">dia todo</div>
    ${doDia.map(({ d, eventos }) => `<div class="dia-todo">${eventos.filter((e) => !e.hora).map((e) => `<button type="button" class="evento-dia-todo" data-acao="evento-editar" data-id="${e.id}" data-dia="${d}">${esc(e.titulo)}</button>`).join("")}</div>`).join("")}
    <div class="horas">${Array.from({ length: h1 - h0 }, (_, i) => `<span>${String(h0 + i).padStart(2, "0")}:00</span>`).join("")}</div>
    ${doDia
      .map(
        ({ d, eventos, tarefas }) => `<div class="coluna-dia ${d === dia ? "hoje" : ""}">
        ${d === dia && agora >= h0 && agora <= h1 ? `<div class="agora" style="--agora:${agora}" data-hora="${agoraHora()}"></div>` : ""}
        ${eventos
          .filter((e) => e.hora)
          .map((e) => {
            const ini = emHoras(e.hora);
            const fim = e.horaFim ? emHoras(e.horaFim) : ini + 1;
            return `<button type="button" class="evento-bloco ${fim - ini < 0.75 ? "curto" : ""}" style="--ini:${ini};--dur:${Math.max(0.5, fim - ini)}" data-acao="evento-editar" data-id="${e.id}" data-dia="${d}"><b>${esc(e.titulo)}</b><span>${e.hora}${e.horaFim ? ` – ${e.horaFim}` : ""}${e.local ? ` · ${esc(e.local)}` : ""}</span></button>`;
          })
          .join("")}
        ${tarefas.map((t) => `<button type="button" class="evento-bloco tarefa-bloco curto" style="--ini:${emHoras(t.hora)};--dur:0.5" data-acao="tarefa-editar" data-id="${t.id}"><b>${ico("circle-check", 11)} ${esc(t.titulo)}</b></button>`).join("")}
      </div>`,
      )
      .join("")}
  </div></div>`;
}

function lista(ctx, base) {
  const dia = ctx.hoje();
  const dias = Array.from({ length: 30 }, (_, i) => somarDias(base, i));
  const blocos = dias
    .map((d) => ({ d, evs: eventosDoDia(ctx.estado.eventos, d) }))
    .filter((x) => x.evs.length)
    .map(({ d, evs }) => `<div class="dia-lista"><h3>${d === dia ? "Hoje · " : ""}${nomeDia(d, { weekday: "long", day: "numeric", month: "long" })}</h3><div class="cartao" style="padding:6px 18px"><ul class="lista lista-agenda">${evs.map((ev) => `<li><span class="hora">${ev.hora ?? "dia todo"}</span><button type="button" class="texto-linha" data-acao="evento-editar" data-id="${ev.id}" data-dia="${d}"><span class="titulo">${esc(ev.titulo)}</span>${ev.local || ev.recorrencia ? `<span class="meta">${[ev.local, descreverRecorrencia(ev.recorrencia)].filter(Boolean).map(esc).join(" · ")}</span>` : ""}</button></li>`).join("")}</ul></div></div>`)
    .join("");
  return blocos || vazio("Nada nos próximos 30 dias.");
}

function mes(ctx, base) {
  const m = mesDe(base);
  const dias = diasDoMes(m);
  const vazios = (deData(dias[0]).getDay() + 6) % 7;
  return `<div class="mes-grade" role="grid">
    ${["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => `<span class="mes-cab">${d}</span>`).join("")}
    ${"<span></span>".repeat(vazios)}
    ${dias
      .map((d) => {
        const evs = eventosDoDia(ctx.estado.eventos, d);
        return `<button type="button" class="mes-dia ${d === ctx.hoje() ? "hoje" : ""}" data-acao="ir-semana" data-dia="${d}">
          <b>${deData(d).getDate()}</b>${evs.slice(0, 3).map((ev) => `<span>${esc(ev.titulo)}</span>`).join("")}${evs.length > 3 ? `<span>+${evs.length - 3}</span>` : ""}
        </button>`;
      })
      .join("")}
  </div>`;
}

export const tela = {
  id: "agenda",
  nome: "Agenda",
  render(ctx) {
    // No celular a lista lê melhor que a grade de horas (como a agenda do iPhone da RING).
    const c = (ctx.cache.agenda ??= { modo: innerWidth < 700 ? "lista" : "semana", base: ctx.hoje() });
    const seg = segundaDe(c.base);
    const titulo =
      c.modo === "mes"
        ? nomeMes(mesDe(c.base))
        : c.modo === "lista"
          ? `A partir de ${nomeDia(c.base, { day: "numeric", month: "long" })}`
          : `${nomeDia(seg, { day: "numeric", month: mesDe(seg) === mesDe(somarDias(seg, 6)) ? undefined : "long" })} a ${nomeDia(somarDias(seg, 6), { day: "numeric", month: "long", year: "numeric" })}`;
    const lembretes = ctx.estado.lembretes;
    return `
      ${cabeca("Agenda")}
      <div class="subbarra">
        <div class="segmentos" role="group">
          <button type="button" data-acao="agenda-modo" data-modo="semana" aria-pressed="${c.modo === "semana"}">Semana</button>
          <button type="button" data-acao="agenda-modo" data-modo="mes" aria-pressed="${c.modo === "mes"}">Mês</button>
          <button type="button" data-acao="agenda-modo" data-modo="lista" aria-pressed="${c.modo === "lista"}">Lista</button>
        </div>
        <div class="direita"><button type="button" class="botao" data-acao="evento-novo" data-dia="${c.base}">${ico("plus", 15)}Novo</button></div>
      </div>
      <div class="subbarra">
        <b class="periodo">${titulo}</b>
        <div class="direita">
          <button type="button" class="redondo mini" data-acao="andar" data-n="-1" aria-label="Anterior">${ico("chevron-left", 16)}</button>
          <button type="button" class="botao secundario mini" data-acao="ir-hoje">Hoje</button>
          <button type="button" class="redondo mini" data-acao="andar" data-n="1" aria-label="Próximo">${ico("chevron-right", 16)}</button>
        </div>
      </div>
      ${c.modo === "semana" ? semana(ctx, c.base) : c.modo === "lista" ? lista(ctx, c.base) : mes(ctx, c.base)}
      <div class="colunas">
      ${secao(
        "Lembretes",
        lembretes.length
          ? `<ul class="lista">${lembretes
              .map(
                (l) => `<li><label class="interruptor"><input type="checkbox" data-acao="lembrete-ligar" data-id="${l.id}" ${l.ativa ? "checked" : ""}><span class="visualmente-oculto">Ligado</span></label>
                <button type="button" class="texto-linha" data-acao="lembrete-editar" data-id="${l.id}"><span class="titulo">${esc(l.texto)}</span><span class="meta"><span>${l.hora}</span><span>${l.dias.length ? l.dias.map((d) => DIAS_CURTOS[d]).join(", ") : "todo dia"}</span></span></button></li>`,
              )
              .join("")}</ul>`
          : vazio("Lembretes tocam no aparelho em que o hub estiver aberto."),
        botaoSec("Novo", "lembrete-novo", { class: "botao secundario mini" }),
      )}
      ${secao(
        "Outras agendas",
        `<p class="sobre">Leve seus compromissos para o Google Agenda, Apple ou Outlook, ou traga de lá, com um arquivo .ics.</p>
        <div class="acoes-form">${botaoSec(`${ico("download", 15)}Exportar .ics`, "exportar-ics")}<label class="botao secundario">${ico("upload", 15)}Importar .ics<input type="file" accept=".ics,text/calendar" data-acao="importar-ics" hidden></label></div>
        ${"Notification" in window && Notification.permission === "default" ? `<p>${botaoSec(`${ico("bell", 15)}Ligar notificações neste aparelho`, "permitir-notificacao")}</p>` : ""}`,
      )}
      </div>
`;
  },
  acoes: {
    ...comp.acoes,
    andar: (ctx, d) => {
      const c = ctx.cache.agenda;
      c.base = c.modo === "mes" ? `${somarMeses(mesDe(c.base), Number(d.n))}-01` : somarDias(c.base, (c.modo === "lista" ? 30 : 7) * Number(d.n));
      ctx.redesenhar();
    },
    "ir-hoje": (ctx) => {
      ctx.cache.agenda.base = ctx.hoje();
      ctx.redesenhar();
    },
    "ir-semana": (ctx, d) => {
      Object.assign(ctx.cache.agenda, { modo: "semana", base: d.dia });
      ctx.redesenhar();
    },
    "agenda-modo": (ctx, d) => {
      ctx.cache.agenda.modo = d.modo;
      ctx.redesenhar();
    },
    "evento-novo": (ctx, d) => ctx.folha("Novo compromisso", formEvento({}, d.dia || ctx.hoje())),
    "evento-editar": (ctx, d) => {
      const ev = ctx.estado.eventos.find((x) => x.id === d.id);
      if (ev) ctx.folha("Compromisso", formEvento(ev, d.dia));
    },
    "evento-pular": async (ctx, d) => {
      const ev = ctx.estado.eventos.find((x) => x.id === d.id);
      if (ev && (await ctx.mudar("eventos", ev.id, { excecoes: [...ev.excecoes, d.dia] }))) ctx.fecharFolha();
    },
    "evento-apagar": async (ctx, d) => (await ctx.apagar("eventos", d.id)) && ctx.fecharFolha(),
    "lembrete-novo": (ctx) => ctx.folha("Novo lembrete", formLembrete()),
    "lembrete-editar": (ctx, d) => ctx.folha("Lembrete", formLembrete(ctx.estado.lembretes.find((l) => l.id === d.id))),
    "lembrete-ligar": (ctx, d, el) => ctx.mudar("lembretes", d.id, { ativa: el.checked }),
    "lembrete-apagar": async (ctx, d) => (await ctx.apagar("lembretes", d.id)) && ctx.fecharFolha(),
    "permitir-notificacao": async (ctx) => {
      await Notification.requestPermission();
      ctx.redesenhar();
    },
    "exportar-ics": (ctx) => {
      const url = URL.createObjectURL(new Blob([paraIcs(ctx.estado.eventos)], { type: "text/calendar" }));
      Object.assign(document.createElement("a"), { href: url, download: "ring-hub-agenda.ics" }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    "importar-ics": async (ctx, d, el) => {
      const arquivo = el.files?.[0];
      if (!arquivo) return;
      const eventos = deIcsTexto(await arquivo.text()).slice(0, 500);
      el.value = "";
      if (!eventos.length) return ctx.avisar("Nenhum compromisso encontrado no arquivo.");
      if (await ctx.lote(eventos.map((dados) => ({ tipo: "criar", colecao: "eventos", dados })))) ctx.avisar(`${eventos.length} compromissos importados.`);
    },
  },
  forms: {
    ...comp.forms,
    evento: (ctx, f) => {
      const recorrencia = f.rec ? { tipo: f.rec, dias: f.rec === "semanal" ? numeros(f.dias) : [], ...(f.rec === "mensal" ? { dia: Number(f.data.slice(8)) } : {}) } : null;
      if (recorrencia?.tipo === "semanal" && !recorrencia.dias.length) recorrencia.dias = [deData(f.data).getDay()];
      const dados = { titulo: f.titulo, data: f.data, hora: ouNada(f.hora), horaFim: ouNada(f.horaFim), local: ouNada(f.local?.trim()), nota: ouNada(f.nota?.trim()), recorrencia };
      return f.id ? ctx.mudar("eventos", f.id, dados) : ctx.criar("eventos", { ...dados, excecoes: [] });
    },
    lembrete: (ctx, f) => {
      const dados = { texto: f.texto, hora: f.hora, dias: numeros(f.dias) };
      return f.id ? ctx.mudar("lembretes", f.id, dados) : ctx.criar("lembretes", { ...dados, ativa: true });
    },
  },
};
