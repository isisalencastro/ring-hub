import { test } from "node:test";
import assert from "node:assert/strict";
import { pedacos, paraJsonl, cabecalho } from "./rag.mjs";
import { secaoDaNota } from "./secoes.mjs";

test("seções da KB pela pasta", () => {
  assert.equal(secaoDaNota("Diário/2026-11-30.md"), "diario");
  assert.equal(secaoDaNota("Sessões/2026-11-30 Deploy.md"), "sessoes");
  assert.equal(secaoDaNota("Aprendizados da IA/Perfil.md"), "ia");
  assert.equal(secaoDaNota("TIL/Closures.md"), "notas");
  assert.equal(secaoDaNota("Diários antigos/x.md"), "notas");
});

test("RAG: pedaços com metadados, id estável e corte por título", () => {
  const texto = "---\ntipo: til\ndata: 2026-11-30\n---\n# Closures\n\nFunção que lembra o escopo. #javascript\n\n## Exemplo\n\n```js\n# não é título\n```\n\nVer [[Escopo]].";
  assert.deepEqual(cabecalho(texto), { tipo: "til", data: "2026-11-30" });
  const p = pedacos({ caminho: "TIL/Closures.md", texto, editada: 0 });
  assert.equal(p.length, 2);
  assert.equal(p[0].id, "TIL/Closures.md#0");
  assert.equal(p[1].trecho, "Exemplo");
  assert.match(p[1].texto, /^Closures › Exemplo/);
  assert.match(p[1].texto, /# não é título/, "título dentro de bloco de código não corta");
  assert.deepEqual(p[0].tags, ["javascript"]);
  assert.equal(p[0].tipo, "til");
  assert.equal(p[0].secao, "notas");
  assert.ok(!p[0].texto.includes("tipo: til"), "o cabeçalho vira metadado, não texto");
});

test("RAG: nota grande vira vários pedaços de até ~1200 caracteres", () => {
  const texto = "# Longa\n\n" + Array.from({ length: 30 }, (_, i) => `Parágrafo ${i} ` + "x".repeat(150)).join("\n\n");
  const p = pedacos({ caminho: "Longa.md", texto });
  assert.ok(p.length > 3);
  assert.ok(p.every((x) => x.texto.length <= 1300));
  const linhas = paraJsonl([{ caminho: "Longa.md", texto }]).trim().split("\n");
  assert.equal(linhas.length, p.length);
  assert.equal(JSON.parse(linhas[0]).id, "Longa.md#0");
});
