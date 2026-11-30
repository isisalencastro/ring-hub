import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarKb } from "./kb.mjs";
import { ErroAcao } from "./nucleo/esquemas.mjs";

test("KnowledgeBase: caminhos seguros, links consertados ao mover, apagar vai para a lixeira", async () => {
  const raiz = await mkdtemp(join(tmpdir(), "kb-"));
  const kb = criarKb(join(raiz, "kb"), join(raiz, "lixeira"));
  await kb.semear();
  for (const ruim of ["../fora.md", "a/../../fora.md", ".obsidian/x.md", "sem-extensao", "nul\0.md"])
    await assert.rejects(kb.salvar(ruim, "x"), ErroAcao, ruim);
  await kb.salvar("Estudos/Pilhas.md", "# Pilhas\n\nVer [[Filas]] #dados");
  await kb.salvar("Filas.md", "# Filas\n\nLigada a [[Pilhas|pilhas]].");
  await assert.rejects(kb.salvar("Filas.md", "x", { nova: true }), ErroAcao);
  const { notas } = await kb.listar();
  assert.deepEqual(notas.find((n) => n.caminho === "Estudos/Pilhas.md").tags, ["dados"]);
  await kb.mover("Estudos/Pilhas.md", "Estudos/Pilha.md");
  assert.match(await kb.ler("Filas.md"), /\[\[Pilha\|pilhas\]\]/);
  assert.equal((await kb.buscar("ligada"))[0].caminho, "Filas.md");
  await kb.apagar("Filas.md");
  await assert.rejects(kb.ler("Filas.md"), ErroAcao);
  assert.equal((await readdir(join(raiz, "lixeira"))).length, 1);
  assert.match(await readFile(join(raiz, "kb", "Comece aqui.md"), "utf8"), /KnowledgeBase/);
});
