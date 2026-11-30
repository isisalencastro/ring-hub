// Agenda em .ics: exportar para o Google Agenda, Apple ou Outlook e importar de lá (o básico: título, data, hora,
// local e repetição diária, semanal ou mensal).
import { ehData } from "./datas.mjs";

const DIAS_ICS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const escIcs = (t) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
const semHifen = (d) => d.replace(/-/g, "");

export function paraIcs(eventos) {
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RING Hub//PT-BR", "CALSCALE:GREGORIAN"];
  for (const e of eventos) {
    linhas.push("BEGIN:VEVENT", `UID:${e.id}@ring-hub`, `SUMMARY:${escIcs(e.titulo)}`);
    if (e.hora) {
      linhas.push(`DTSTART:${semHifen(e.data)}T${e.hora.replace(":", "")}00`);
      if (e.horaFim) linhas.push(`DTEND:${semHifen(e.data)}T${e.horaFim.replace(":", "")}00`);
    } else linhas.push(`DTSTART;VALUE=DATE:${semHifen(e.data)}`);
    if (e.local) linhas.push(`LOCATION:${escIcs(e.local)}`);
    if (e.nota) linhas.push(`DESCRIPTION:${escIcs(e.nota)}`);
    const r = e.recorrencia;
    if (r?.tipo === "diaria") linhas.push("RRULE:FREQ=DAILY");
    if (r?.tipo === "semanal") linhas.push(`RRULE:FREQ=WEEKLY;BYDAY=${r.dias.map((d) => DIAS_ICS[d]).join(",")}`);
    if (r?.tipo === "mensal") linhas.push(`RRULE:FREQ=MONTHLY;BYMONTHDAY=${r.dia ?? 1}`);
    for (const x of e.excecoes ?? []) linhas.push(`EXDATE;VALUE=DATE:${semHifen(x)}`);
    linhas.push("END:VEVENT");
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n");
}

const deIcs = (t) => t.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

/** Eventos lidos de um .ics, já no formato da coleção `eventos` (sem id). Ignora o que não entende. */
export function deIcsTexto(texto) {
  // Linhas dobradas (começando com espaço) continuam a anterior.
  const linhas = texto.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const eventos = [];
  let atual = null;
  for (const l of linhas) {
    if (l === "BEGIN:VEVENT") atual = { excecoes: [] };
    else if (l === "END:VEVENT" && atual) {
      if (atual.titulo && atual.data) eventos.push(atual);
      atual = null;
    } else if (atual) {
      const i = l.indexOf(":");
      if (i < 0) continue;
      const chave = l.slice(0, i).split(";")[0].toUpperCase();
      const valor = l.slice(i + 1);
      const m = valor.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
      if (chave === "SUMMARY") atual.titulo = deIcs(valor).slice(0, 200);
      else if (chave === "LOCATION" && valor) atual.local = deIcs(valor).slice(0, 200);
      else if (chave === "DTSTART" && m) {
        atual.data = `${m[1]}-${m[2]}-${m[3]}`;
        if (m[4]) atual.hora = `${m[4]}:${m[5]}`;
      } else if (chave === "DTEND" && m?.[4]) atual.horaFim = `${m[4]}:${m[5]}`;
      else if (chave === "EXDATE" && m) atual.excecoes.push(`${m[1]}-${m[2]}-${m[3]}`);
      else if (chave === "RRULE") {
        const p = Object.fromEntries(valor.split(";").map((x) => x.split("=")));
        if (p.FREQ === "DAILY") atual.recorrencia = { tipo: "diaria", dias: [] };
        if (p.FREQ === "WEEKLY") atual.recorrencia = { tipo: "semanal", dias: (p.BYDAY ?? "").split(",").map((d) => DIAS_ICS.indexOf(d.slice(-2))).filter((d) => d >= 0) };
        if (p.FREQ === "MONTHLY") atual.recorrencia = { tipo: "mensal", dias: [], dia: Number(p.BYMONTHDAY) || undefined };
      }
    }
  }
  return eventos.filter((e) => ehData(e.data)).map((e) => {
    // Semanal sem BYDAY: o dia da semana da data de início.
    if (e.recorrencia?.tipo === "semanal" && !e.recorrencia.dias.length) e.recorrencia.dias = [new Date(`${e.data}T12:00`).getDay()];
    if (e.recorrencia?.tipo === "mensal" && !e.recorrencia.dia) e.recorrencia.dia = Number(e.data.slice(8));
    return e;
  });
}
