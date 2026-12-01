import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Sobe um hub de verdade numa pasta temporária e conversa com ele como um cliente MCP.
const PORTA = 4900 + Math.floor(Math.random() * 90);
const BASE = `http://localhost:${PORTA}`;
const dados = await mkdtemp(join(tmpdir(), "hub-mcp-"));
// Um hub antigo (2.1), com a memória ainda na pasta "Memória": o servidor precisa renomear sem perder nada.
await mkdir(join(dados, "kb", "Memória"), { recursive: true });
await writeFile(join(dados, "kb", "Memória", "Rotina.md"), "# Rotina\n\n- Acorda às 7h · _Você, 2026-11-01_\n");
const hub = spawn(process.execPath, ["servidor.mjs"], { env: { ...process.env, PORT: String(PORTA), HUB_DADOS: dados }, stdio: "ignore" });
after(() => hub.kill());
for (let i = 0; i < 50; i++) {
  if (await fetch(`${BASE}/api/dados`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}
const post = (caminho, corpo, extra = {}) => fetch(BASE + caminho, { method: "POST", headers: { "Content-Type": "application/json", ...extra }, body: JSON.stringify(corpo) });
const criarChave = async (escopo) => (await (await post("/api/agentes/criar", { nome: `Teste ${escopo}`, escopo })).json()).chave;
let n = 0;
const rpc = async (chave, method, params) => (await (await post("/mcp", { jsonrpc: "2.0", id: ++n, method, params }, { Authorization: `Bearer ${chave}` })).json());
const chamar = async (chave, name, args = {}) => (await rpc(chave, "tools/call", { name, arguments: args })).result;

test("MCP: sem chave não entra; com chave, conversa", async () => {
  assert.equal((await post("/mcp", { jsonrpc: "2.0", id: 1, method: "ping" })).status, 401);
  assert.equal((await post("/mcp", { jsonrpc: "2.0", id: 1, method: "ping" }, { Authorization: "Bearer " + "0".repeat(64) })).status, 401);
  const chave = await criarChave("ler");
  const ini = await rpc(chave, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "teste", version: "1" } });
  assert.equal(ini.result.serverInfo.name, "ring-hub");
  assert.match(ini.result.instructions, /memorias/);
  const notif = await post("/mcp", { jsonrpc: "2.0", method: "notifications/initialized" }, { Authorization: `Bearer ${chave}` });
  assert.equal(notif.status, 202);
  const nomes = (await rpc(chave, "tools/list")).result.tools.map((t) => t.name);
  assert.ok(nomes.includes("resumo_do_dia") && nomes.includes("memorias"));
  assert.ok(!nomes.includes("lembrar"), "chave de leitura não vê ferramentas de escrita");
  const r = await chamar(chave, "lembrar", { fato: "x", assunto: "y" });
  assert.equal(r.isError, true);
  const outra = await post("/mcp", { jsonrpc: "2.0", id: 9, method: "ping" }, { Authorization: `Bearer ${chave}`, Origin: "http://site-malicioso.com" });
  assert.equal(outra.status, 403, "origem de outro site é recusada");
});

test("MCP: a IA captura, cria, conclui e aprende sobre a pessoa", async () => {
  const chave = await criarChave("escrever");
  let r = await chamar(chave, "capturar", { frase: "dentista sexta 14:30" });
  assert.equal(r.structuredContent.entendeu, "compromisso");
  r = await chamar(chave, "capturar", { frase: "gastei 32 no almoço" });
  assert.equal(r.structuredContent.entendeu, "gasto");
  r = await chamar(chave, "criar_tarefa", { titulo: "Revisar PR", prioridade: "alta", etiquetas: ["#Trabalho"] });
  const id = r.structuredContent.criada.id;
  assert.equal(r.structuredContent.criada.origem, "Teste escrever");
  r = await chamar(chave, "concluir_tarefa", { id });
  assert.equal(r.structuredContent.feita, true);
  r = await chamar(chave, "lembrar", { fato: "Prefere estudar à noite", assunto: "estudos" });
  assert.equal(r.structuredContent.guardado, true);
  r = await chamar(chave, "lembrar", { fato: "prefere estudar a noite", assunto: "Estudos" });
  assert.equal(r.structuredContent.guardado, false);
  r = await chamar(chave, "lembrar", { fato: "minha senha do banco é 1234", assunto: "Dinheiro" });
  assert.equal(r.isError, true, "não guarda segredos");
  r = await chamar(chave, "memorias", {});
  const textos = r.structuredContent.itens.map((x) => x.caminho);
  assert.ok(textos.includes("Aprendizados da IA/Perfil.md") && textos.includes("Aprendizados da IA/Estudos.md"));
  assert.ok(textos.includes("Aprendizados da IA/Rotina.md"), "a pasta antiga Memória foi renomeada");
  r = await chamar(chave, "registrar_sessao", { titulo: "Deploy do portfólio", resumo: "Subi o site novo.", feito: ["Build", "Deploy"], proximos: ["Revisar SEO"] });
  assert.equal(r.structuredContent.continuacao, false);
  const sessao = r.structuredContent.caminho;
  assert.match(sessao, /^Sessões\/\d{4}-\d{2}-\d{2} Deploy do portfólio\.md$/);
  r = await chamar(chave, "registrar_sessao", { titulo: "Deploy do portfólio", feito: ["Ajustei o cache"] });
  assert.equal(r.structuredContent.continuacao, true);
  r = await chamar(chave, "ler_nota", { caminho: sessao });
  assert.match(r.structuredContent.texto, /tipo: sessao[\s\S]*- \[ \] Revisar SEO[\s\S]*Continuação[\s\S]*Ajustei o cache/);
  r = await chamar(chave, "registrar_sessao", { titulo: "Vazia" });
  assert.equal(r.isError, true, "sessão sem conteúdo é recusada");
  r = await chamar(chave, "listar_notas", { secao: "sessoes" });
  assert.deepEqual(r.structuredContent.itens.map((n) => n.caminho), [sessao]);
  r = await chamar(chave, "escrever_nota", { caminho: "TIL/Closures", texto: "# Closures\n\nFunção que lembra o escopo." });
  assert.equal(r.structuredContent.caminho, "TIL/Closures.md");
  r = await chamar(chave, "escrever_nota", { caminho: "../fora.md", texto: "x" });
  assert.equal(r.isError, true, "não sai da KnowledgeBase");
  r = await chamar(chave, "buscar", { texto: "closures" });
  assert.equal(r.structuredContent.notas[0].caminho, "TIL/Closures.md");
  r = await chamar(chave, "resumo_do_dia");
  assert.ok(r.structuredContent.dinheiro_no_mes.saiu.includes("32"));
  const ag = await (await fetch(`${BASE}/api/agentes`)).json();
  assert.ok(ag.atividade.some((a) => a.ferramenta === "lembrar" && a.agente === "Teste escrever"));
  assert.ok(ag.agentes.every((a) => !("hash" in a)), "o hash da chave não sai do servidor");
});

test("KB exportada para RAG em JSONL", async () => {
  const r = await fetch(`${BASE}/api/kb/rag.jsonl`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /ndjson/);
  const linhas = (await r.text()).trim().split("\n").map((l) => JSON.parse(l));
  const secoes = new Set(linhas.map((l) => l.secao));
  assert.ok(secoes.has("ia") && secoes.has("sessoes") && secoes.has("notas"));
  assert.ok(linhas.every((l) => l.id && l.texto && l.caminho));
  assert.equal(new Set(linhas.map((l) => l.id)).size, linhas.length, "ids únicos");
});

test("ditado: só aceita áudio cru e da mesma origem", async () => {
  const json = await post("/api/ditado", {});
  assert.equal(json.status, 400);
  const fora = await fetch(BASE + "/api/ditado", { method: "POST", headers: { "Content-Type": "application/octet-stream", Origin: "http://mau.com" }, body: new Uint8Array(10) });
  assert.equal(fora.status, 403);
  const estado = await (await fetch(BASE + "/api/ditado")).json();
  assert.equal(typeof estado.disponivel, "boolean");
});

test("MCP pela ponte stdio", async () => {
  const chave = await criarChave("ler");
  const ponte = spawn(process.execPath, ["mcp-stdio.mjs"], { env: { ...process.env, HUB_URL: BASE, HUB_CHAVE: chave } });
  let saida = "";
  ponte.stdout.on("data", (d) => (saida += d));
  ponte.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } }) + "\n");
  ponte.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  ponte.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "agenda", arguments: { dias: 7 } } }) + "\n");
  ponte.stdin.end();
  await new Promise((r) => ponte.on("close", r));
  const linhas = saida.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(linhas.length, 2, "notificação não tem resposta");
  assert.equal(linhas.find((l) => l.id === 1).result.serverInfo.name, "ring-hub");
  assert.ok(Array.isArray(linhas.find((l) => l.id === 2).result.structuredContent.itens));
});
