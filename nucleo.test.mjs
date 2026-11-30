import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicar, ErroAcao, estadoVazio, paraCentavos, resumoDoMes, sequencia, somarDias, ultimosDias } from "./nucleo.mjs";

test("paraCentavos entende o jeito brasileiro e recusa lixo", () => {
  assert.equal(paraCentavos("12,50"), 1250);
  assert.equal(paraCentavos("1.234,5"), 123450);
  assert.equal(paraCentavos("1.234"), 123400);
  assert.equal(paraCentavos("7.5"), 750);
  assert.equal(paraCentavos("R$ 3"), 300);
  for (const ruim of ["", "abc", "-3", "1e5", "12,5x", null]) assert.equal(paraCentavos(ruim), null, String(ruim));
});

test("datas viram o mês e o ano", () => {
  assert.equal(somarDias("2026-12-31", 1), "2027-01-01");
  assert.deepEqual(ultimosDias("2026-03-02", 3), ["2026-02-28", "2026-03-01", "2026-03-02"]);
});

test("sequência conta dias seguidos e não quebra com hoje em aberto", () => {
  const h = { feitosEm: ["2026-11-27", "2026-11-28", "2026-11-29"] };
  assert.equal(sequencia(h, "2026-11-30"), 3);
  assert.equal(sequencia({ feitosEm: [...h.feitosEm, "2026-11-30"] }, "2026-11-30"), 4);
  assert.equal(sequencia(h, "2026-12-01"), 0);
});

test("aplicar cria, marca e apaga sem mexer no estado antigo", () => {
  const vazio = estadoVazio();
  let e = aplicar(vazio, { tipo: "habito.criar", titulo: "Ler", icone: "📚📚📚" });
  assert.equal(vazio.habitos.length, 0);
  const id = e.habitos[0].id;
  assert.equal(e.habitos[0].icone, "📚📚");
  e = aplicar(e, { tipo: "habito.marcar", id }, "2026-11-30");
  assert.deepEqual(e.habitos[0].feitosEm, ["2026-11-30"]);
  e = aplicar(e, { tipo: "habito.marcar", id }, "2026-11-30");
  assert.deepEqual(e.habitos[0].feitosEm, []);
  assert.throws(() => aplicar(e, { tipo: "habito.marcar", id, dia: "2026-12-01" }, "2026-11-30"), ErroAcao);

  e = aplicar(e, { tipo: "lancamento.criar", descricao: "Salário", valor: "3.000", sentido: "entrada", dia: "2026-11-05" });
  e = aplicar(e, { tipo: "lancamento.criar", descricao: "Mercado", valor: "250,40", sentido: "saida", dia: "2026-11-06" });
  e = aplicar(e, { tipo: "lancamento.criar", descricao: "Outro mês", valor: "10", sentido: "saida", dia: "2026-10-30" });
  assert.deepEqual(resumoDoMes(e.lancamentos, "2026-11"), { entradas: 300000, saidas: 25040, saldo: 274960 });
});

test("aplicar recusa o que vem errado da rede", () => {
  const e = estadoVazio();
  const ruins = [
    { tipo: "tarefa.criar", titulo: "   " },
    { tipo: "tarefa.criar", titulo: "x".repeat(201) },
    { tipo: "tarefa.criar", titulo: "ok", dia: "2026-02-30" },
    { tipo: "tarefa.alternar", id: "nao-existe" },
    { tipo: "lancamento.criar", descricao: "x", valor: "0", sentido: "saida" },
    { tipo: "lancamento.criar", descricao: "x", valor: "5", sentido: "talvez" },
    { tipo: "__proto__" },
    null,
  ];
  for (const a of ruins) assert.throws(() => aplicar(e, a), ErroAcao, JSON.stringify(a));
});
