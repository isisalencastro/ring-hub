import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicar, ErroAcao, estadoVazio } from "./esquemas.mjs";
import { alternarTarefa, ocorreEm, sequencia, tarefasDoDia } from "./vida.mjs";
import { responder, revisaoNova } from "./estudos.mjs";
import { paraCentavos, previstasDoMes, resumoDoMes, saldoDiaADia } from "./financas.mjs";
import { progresso } from "./metas.mjs";
import { alternarCaixa, linksDaNota, paraHtml, tagsDaNota } from "./markdown.mjs";
import { deIcsTexto, paraIcs } from "./ics.mjs";
import { lerAnalise, lerSeries, mudarGramas } from "./corpo.mjs";
import { semanasAte, somarDias } from "./datas.mjs";

test("aplicar cria, muda, apaga e valida", () => {
  let e = aplicar(estadoVazio(), { tipo: "criar", colecao: "tarefas", dados: { titulo: " Estudar ", feita: false, extra: "cai fora" } });
  const t = e.tarefas[0];
  assert.equal(t.titulo, "Estudar");
  assert.equal(t.extra, undefined);
  assert.deepEqual(t.etiquetas, []);
  e = aplicar(e, { tipo: "mudar", colecao: "tarefas", id: t.id, dados: { prioridade: "alta", data: "2026-12-01" } });
  assert.equal(e.tarefas[0].prioridade, "alta");
  e = aplicar(e, { tipo: "mudar", colecao: "tarefas", id: t.id, dados: { prioridade: null } });
  assert.equal(e.tarefas[0].prioridade, undefined);
  e = aplicar(e, { tipo: "config", dados: { metaAgua: 8 } });
  assert.equal(e.config.metaAgua, 8);
  e = aplicar(e, { tipo: "lote", acoes: [{ tipo: "apagar", colecao: "tarefas", id: t.id }] });
  assert.equal(e.tarefas.length, 0);
  const ruins = [
    { tipo: "criar", colecao: "tarefas", dados: { titulo: "", feita: false } },
    { tipo: "criar", colecao: "tarefas", dados: { titulo: "x", feita: "sim" } },
    { tipo: "criar", colecao: "tarefas", dados: { titulo: "x", feita: false, data: "2026-02-30" } },
    { tipo: "criar", colecao: "__proto__", dados: {} },
    { tipo: "criar", colecao: "materias", dados: { titulo: "x", cor: "azul", links: [{ titulo: "a", url: "javascript:alert(1)" }] } },
    { tipo: "mudar", colecao: "tarefas", id: "nao", dados: {} },
    { tipo: "config", dados: { metaAgua: 999 } },
    null,
  ];
  for (const a of ruins) assert.throws(() => aplicar(e, a), ErroAcao, JSON.stringify(a));
});

test("recorrência, tarefas do dia e sequência", () => {
  assert.equal(ocorreEm({ tipo: "mensal", dias: [], dia: 31 }, "2026-01-01", "2026-02-28"), true);
  assert.equal(ocorreEm({ tipo: "semanal", dias: [1] }, "2026-11-01", "2026-11-30"), true);
  assert.equal(ocorreEm({ tipo: "semanal", dias: [1] }, "2026-12-01", "2026-11-30"), false);
  const tarefas = [
    { id: "a", titulo: "atrasada", data: "2026-11-20", feita: false, feitasEm: [], etiquetas: [] },
    { id: "b", titulo: "todo dia", recorrencia: { tipo: "diaria", dias: [] }, feita: false, feitasEm: [], etiquetas: [] },
  ];
  assert.deepEqual(tarefasDoDia(tarefas, "2026-11-30", "2026-11-30").map((t) => t.id).sort(), ["a", "b"]);
  assert.deepEqual(alternarTarefa(tarefas[1], "2026-11-30"), { feitasEm: ["2026-11-30"] });
  const h = { dias: [], feitosEm: ["2026-11-27", "2026-11-28", "2026-11-29"] };
  assert.equal(sequencia(h, "2026-11-30"), 3);
  assert.equal(sequencia({ dias: [1, 2, 3, 4, 5], feitosEm: ["2026-11-27"] }, "2026-11-30"), 1, "fim de semana não quebra");
});

test("revisão espaçada", () => {
  let r = revisaoNova("2026-11-30");
  r = responder(r, 2, "2026-11-30");
  assert.equal(r.proxima, "2026-12-01");
  r = responder(r, 2, "2026-12-01");
  assert.equal(r.intervalo, 6);
  r = responder(r, 0, "2026-12-07");
  assert.deepEqual([r.repeticoes, r.proxima], [0, "2026-12-08"]);
});

test("dinheiro", () => {
  assert.equal(paraCentavos("1.234,5"), 123450);
  assert.equal(paraCentavos("7.5"), 750);
  assert.equal(paraCentavos("-3"), null);
  const contas = [
    { id: "aluguel", motivo: "Aluguel", valor: 100000, tipo: "saida", dia: 10, ativa: true },
    { id: "curso", motivo: "Curso", valor: 10000, tipo: "saida", dia: 5, desde: "2026-10", meses: 2, ativa: true },
  ];
  const lanc = [
    { tipo: "entrada", valor: 300000, data: "2026-11-05" },
    { tipo: "saida", valor: 100000, data: "2026-11-10", conta: "aluguel" },
  ];
  assert.equal(previstasDoMes(contas, lanc, "2026-11").length, 1, "aluguel pago, curso na 2a parcela");
  assert.equal(previstasDoMes(contas, lanc, "2026-12").length, 1, "curso acabou");
  assert.deepEqual(resumoDoMes(lanc, contas, "2026-11"), { entradas: 300000, saidas: 100000, saldo: 200000, aReceber: 0, aPagar: 10000, previsto: 190000 });
  const dias = saldoDiaADia(lanc, contas, "2026-11", "2026-11-01");
  assert.equal(dias[4].saldo, 290000);
  assert.equal(dias.at(-1).saldo, 190000);
});

test("meta medida pelo hub", () => {
  const e = { ...estadoVazio(), habitos: [{ id: "h", feitosEm: ["2026-11-24", "2026-11-25", "2026-11-10"] }] };
  const p = progresso({ medida: { tipo: "habito", habito: "h", alvo: 4, periodo: "semana" } }, e, "2026-11-26");
  assert.deepEqual([p.atual, p.fracao], [2, 0.5]);
});

test("markdown seguro e do jeito do Obsidian", () => {
  const md = "---\ntag: x\n---\n# Oi\n<script>alert(1)</script>\n- [ ] fazer [[Outra nota|outra]] #js\n```js\nconst a = '<b>';\n```\n[link](javascript:alert(1))";
  const html = paraHtml(md, ["Pasta/Outra nota.md"]);
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes('href="javascript'));
  assert.ok(html.includes('href="#kb/Pasta%2FOutra%20nota.md"'));
  assert.ok(html.includes('data-caixa="5"'));
  assert.ok(html.includes("&#60;b&#62;"));
  assert.deepEqual(linksDaNota(md), ["Outra nota"]);
  assert.deepEqual(tagsDaNota(md), ["js"]);
  assert.ok(alternarCaixa(md, 5).includes("- [x] fazer"));
});

test("ics ida e volta", () => {
  const ev = [{ id: "1", titulo: "Aula, de; JS", data: "2026-12-01", hora: "19:00", horaFim: "21:00", recorrencia: { tipo: "semanal", dias: [2, 4] }, excecoes: ["2026-12-08"] }];
  const [volta] = deIcsTexto(paraIcs(ev));
  assert.deepEqual(volta, { titulo: "Aula, de; JS", data: "2026-12-01", hora: "19:00", horaFim: "21:00", recorrencia: { tipo: "semanal", dias: [2, 4] }, excecoes: ["2026-12-08"] });
});

test("treino e calorias", () => {
  assert.deepEqual(lerSeries("3x12 40"), [{ reps: 12, kg: 40 }, { reps: 12, kg: 40 }, { reps: 12, kg: 40 }]);
  assert.deepEqual(lerSeries("12x40, 10x42,5"), [{ reps: 12, kg: 40 }, { reps: 10, kg: 42.5 }]);
  assert.equal(mudarGramas({ nome: "arroz", gramas: 100, kcal: 130, proteina: 2.5, carboidrato: 28, gordura: 0.3 }, 200).kcal, 260);
  assert.equal(lerAnalise('Claro! {"itens":[{"nome":"Arroz","gramas":150,"kcal":195}]}')[0].kcal, 195);
  assert.deepEqual(lerAnalise("sem json"), []);
});

test("datas", () => {
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  const s = semanasAte("2026-11-30", 2);
  assert.deepEqual([s[1][0], s[1][6]], ["2026-11-30", "2026-12-06"]);
});

import { comFato, fatosDe, nomeDoAssunto, caminhoDoAssunto } from "./memoria.mjs";

test("memória da IA: um fato por linha, sem repetir, com fonte e dia", () => {
  assert.equal(caminhoDoAssunto("estudos/carreira"), "Aprendizados da IA/Estudos carreira.md");
  assert.equal(nomeDoAssunto(""), "Geral");
  let r = comFato("", { assunto: "estudos", fato: "Prefere estudar à noite", fonte: "Claude", dia: "2026-11-30" });
  assert.ok(r.novo && r.texto.startsWith("# Estudos"));
  r = comFato(r.texto, { assunto: "estudos", fato: "prefere estudar a noite.", fonte: "Cursor", dia: "2026-12-01" });
  assert.equal(r.novo, false, "o mesmo fato com acento e caixa diferentes não repete");
  r = comFato(r.texto, { assunto: "estudos", fato: "Usa cartões para revisar", fonte: "Claude", dia: "2026-12-01" });
  assert.deepEqual(fatosDe(r.texto), [
    { fato: "Prefere estudar à noite", fonte: "Claude", dia: "2026-11-30" },
    { fato: "Usa cartões para revisar", fonte: "Claude", dia: "2026-12-01" },
  ]);
  assert.throws(() => comFato("", { fato: "  " }));
});
