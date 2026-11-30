#!/usr/bin/env node
// Ponte stdio → HTTP para clientes MCP que só sabem abrir um processo (Claude Desktop, alguns editores).
// Cada linha JSON-RPC que chega na entrada vai para POST <HUB_URL>/mcp; a resposta sai na saída, uma por linha.
// Uso: HUB_CHAVE=<chave do agente> [HUB_URL=http://localhost:4747] node mcp-stdio.mjs
import { createInterface } from "node:readline";

const url = (process.env.HUB_URL || "http://localhost:4747").replace(/\/+$/, "") + "/mcp";
const chave = process.env.HUB_CHAVE;
if (!chave) {
  console.error("Falta HUB_CHAVE: crie uma chave na área Agentes do RING Hub.");
  process.exit(1);
}

const linhas = createInterface({ input: process.stdin });
let pendentes = 0;
let fechou = false;
const talvezSair = () => fechou && pendentes === 0 && process.exit(0);

linhas.on("line", async (linha) => {
  if (!linha.trim()) return;
  pendentes++;
  let id = null;
  try {
    id = JSON.parse(linha).id ?? null;
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${chave}` }, body: linha });
    if (r.status === 202) return;
    const texto = await r.text();
    if (!r.ok && !texto.startsWith("{\"jsonrpc\"")) throw new Error(`hub respondeu ${r.status}: ${texto.slice(0, 200)}`);
    process.stdout.write(texto.trim() + "\n");
  } catch (e) {
    console.error(`[ring-hub-mcp] ${e.message}`);
    if (id !== null) process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32000, message: `RING Hub fora do ar em ${url}? ${e.message}` } }) + "\n");
  } finally {
    pendentes--;
    talvezSair();
  }
});
linhas.on("close", () => {
  fechou = true;
  talvezSair();
});
