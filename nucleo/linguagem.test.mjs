import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretar } from "./linguagem.mjs";

// Quarta-feira, 7 de outubro de 2026, 10h.
const AGORA = new Date(2026, 9, 7, 10, 0);
const i = (t) => interpretar(t, AGORA);

test("tarefa com hora vira tarefa de hoje", () => {
  assert.deepEqual(i("ligar pro banco 15h"), { tipo: "tarefa", titulo: "Ligar pro banco", data: "2026-10-07", hora: "15:00", etiquetas: [] });
});

test("horas em vários formatos", () => {
  assert.equal(i("revisar PR 15h30").hora, "15:30");
  assert.equal(i("revisar PR 9:05").hora, "09:05");
  assert.equal(i("treino às 7").hora, "07:00");
  assert.equal(i("jantar 8 da noite").hora, "20:00");
  assert.equal(i("ligar às 3 da tarde").hora, "15:00");
  assert.equal(i("almoço meio-dia").hora, "12:00");
});

test("datas relativas e dias da semana", () => {
  assert.equal(i("comprar ração amanhã").data, "2026-10-08");
  assert.equal(i("pagar luz depois de amanhã").data, "2026-10-09");
  assert.equal(i("enviar portfólio sexta").data, "2026-10-09");
  assert.equal(i("enviar portfólio na segunda-feira").data, "2026-10-12");
  assert.equal(i("revisar hoje").data, "2026-10-07");
  assert.equal(i("estudar em 3 dias").data, "2026-10-10");
  assert.equal(i("planejar semana que vem").data, "2026-10-14");
});

test("datas fixas", () => {
  assert.equal(i("prova 20/10").data, "2026-10-20");
  assert.equal(i("renovar 05/01").data, "2027-01-05");
  assert.equal(i("viagem 15 de novembro").data, "2026-11-15");
  assert.equal(i("pagar cartão dia 5").data, "2026-11-05");
  assert.equal(i("pagar aluguel dia 10").data, "2026-10-10");
});

test("palavras de compromisso viram evento", () => {
  const e = i("dentista sexta 14:30");
  assert.equal(e.tipo, "evento");
  assert.equal(e.titulo, "Dentista");
  assert.equal(e.data, "2026-10-09");
  assert.equal(e.hora, "14:30");
  assert.equal(i("reunião com a Ana amanhã 10h").titulo, "Reunião com a Ana");
});

test("recorrência", () => {
  assert.deepEqual(i("academia toda segunda 7h").recorrencia, { tipo: "semanal", dias: [1] });
  assert.equal(i("academia toda segunda 7h").titulo, "Academia");
  assert.deepEqual(i("beber água todo dia").recorrencia, { tipo: "diaria" });
  assert.deepEqual(i("pagar internet todo dia 10").recorrencia, { tipo: "mensal", dia: 10 });
  assert.equal(i("pagar internet todo dia 10").titulo, "Pagar internet");
});

test("gasto", () => {
  const g = i("gastei 30 no mercado");
  assert.equal(g.tipo, "gasto");
  assert.equal(g.valor, 30);
  assert.equal(g.titulo, "Mercado");
  assert.equal(i("paguei R$ 12,50 uber").valor, 12.5);
  assert.equal(i("gasto: 40 farmácia").titulo, "Farmácia");
  const r = i("recebi 500 do freela");
  assert.deepEqual([r.tipo, r.valor, r.titulo], ["receita", 500, "Freela"]);
  assert.equal(i("entrou 3000,50 salário").valor, 3000.5);
});

test("nota, link, lembrete, etiquetas e prioridade", () => {
  assert.deepEqual(i("nota: ideia de vídeo sobre agentes"), { tipo: "nota", titulo: "Ideia de vídeo sobre agentes", etiquetas: [] });
  const l = i("artigo bom https://exemplo.com/x");
  assert.equal(l.tipo, "link");
  assert.equal(l.url, "https://exemplo.com/x");
  assert.equal(l.titulo, "artigo bom");
  const r = i("me lembra de tomar remédio 21h");
  assert.equal(r.tipo, "lembrete");
  assert.equal(r.titulo, "Tomar remédio");
  assert.equal(r.hora, "21:00");
  const t = i("estudar rust #estudos urgente");
  assert.deepEqual(t.etiquetas, ["estudos"]);
  assert.equal(t.prioridade, "alta");
  assert.equal(t.titulo, "Estudar rust");
});

test("texto sem data nem hora fica só como tarefa", () => {
  assert.deepEqual(i("organizar a gaveta"), { tipo: "tarefa", titulo: "Organizar a gaveta", etiquetas: [] });
});

test("captura: treino feito vira treino, com tipo, duração e rounds", () => {
  const agora = new Date(2026, 9, 9, 20, 0);
  const t = (s) => {
    const c = interpretar(s, agora);
    return [c.tipo, c.titulo, c.data, c.treino];
  };
  assert.deepEqual(t("treinei boxe 1h, 8 rounds"), ["treino", "Boxe", "2026-10-09", { tipo: "luta", minutos: 60, rounds: 8 }]);
  assert.deepEqual(t("malhei perna 50 min"), ["treino", "Perna", "2026-10-09", { tipo: "musculacao", minutos: 50 }]);
  assert.deepEqual(t("corri 30 minutos ontem"), ["treino", "Cardio", "2026-10-08", { tipo: "cardio", minutos: 30 }]);
  assert.deepEqual(t("fiz sparring 1h30"), ["treino", "Sparring", "2026-10-09", { tipo: "luta", minutos: 90 }]);
  assert.deepEqual(t("treino: yoga 40 min"), ["treino", "Yoga", "2026-10-09", { tipo: "outro", minutos: 40 }]);
  assert.equal(interpretar("treinar boxe amanhã 7h", agora).tipo, "tarefa", "o que vai fazer é tarefa, não treino feito");
});
