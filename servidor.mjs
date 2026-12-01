#!/usr/bin/env node
// O servidor do RING Hub: roda no seu computador, guarda tudo num arquivo JSON (e a KnowledgeBase em arquivos .md)
// e serve o app para o celular.
// O computador em que ele roda é o "deck": quem abre http://localhost é dono; qualquer outro aparelho entra com o
// código de 6 dígitos que aparece na tela do computador.
import { createServer } from "node:http";
import { randomBytes, randomInt, createHash, timingSafeEqual } from "node:crypto";
import { readFile, writeFile, rename, mkdir, stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { join, normalize, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { aplicar, COLECOES, ErroAcao, estadoVazio, validar } from "./nucleo/esquemas.mjs";
import { criarKb } from "./kb.mjs";
import { IA_PADRAO, perguntar, validarConfigIa } from "./ia.mjs";
import { atender } from "./mcp.mjs";
import { criarDitado, pastaDosModelos, TAXA, MAXIMO_S } from "./ditado.mjs";
import { PERFIL, TEXTO_PERFIL, PASTA_MEMORIA, PASTA_MEMORIA_ANTIGA, caminhoDoAssunto, comFato } from "./nucleo/memoria.mjs";
import { PASTA_SESSOES } from "./nucleo/secoes.mjs";
import { paraJsonl } from "./nucleo/rag.mjs";
import { hoje as hojeDe } from "./nucleo/datas.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const PUBLICO = join(RAIZ, "public");
const NUCLEO = join(RAIZ, "nucleo");
const DADOS = process.env.HUB_DADOS || join(RAIZ, "dados");
const PORTA = Number(process.env.PORT || 4747);
const VALIDADE_CODIGO = 5 * 60_000;

// ---------- disco ----------

async function lerJson(arquivo, padrao) {
  try {
    return JSON.parse(await readFile(join(DADOS, arquivo), "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return padrao;
    throw e;
  }
}

// Grava num temporário e renomeia: se a luz cair no meio, o arquivo antigo continua inteiro.
async function gravarJson(arquivo, valor) {
  await mkdir(DADOS, { recursive: true });
  const destino = join(DADOS, arquivo);
  await writeFile(destino + ".tmp", JSON.stringify(valor, null, 2));
  await rename(destino + ".tmp", destino);
}

// Dados da versão 1.0 (tarefas com `dia`, lançamentos com `dia`) passam para o formato atual na leitura.
function migrar(e) {
  const v = { ...estadoVazio(), ...e };
  v.tarefas = v.tarefas.map(({ dia, ...t }) => ({ etiquetas: [], feitasEm: [], ...t, ...(dia ? { data: dia } : {}) }));
  v.lancamentos = v.lancamentos.map(({ dia, ...l }) => ({ ...l, data: l.data ?? dia }));
  v.habitos = v.habitos.map((h) => ({ dias: [], ...h, icone: h.icone || undefined }));
  return v;
}

let estado = migrar(await lerJson("hub.json", {}));
let aparelhos = await lerJson("aparelhos.json", []);
let configIa = { ...IA_PADRAO, ligada: false, ...(await lerJson("ia.json", {})) };
const kb = criarKb(join(DADOS, "kb"), join(DADOS, "lixeira"));
await kb.semear();
// A pasta da memória da IA se chamava "Memória" até a 2.1: renomeia uma vez, sem perder nada.
const existe = (p) => stat(p).then(() => true, () => false);
if ((await existe(join(DADOS, "kb", PASTA_MEMORIA_ANTIGA))) && !(await existe(join(DADOS, "kb", PASTA_MEMORIA))))
  await rename(join(DADOS, "kb", PASTA_MEMORIA_ANTIGA), join(DADOS, "kb", PASTA_MEMORIA));
await kb.criarPasta(PASTA_SESSOES);
// A memória da IA começa com o Perfil (também em hubs criados antes dela existir).
await kb.ler(PERFIL).catch(() => kb.salvar(PERFIL, TEXTO_PERFIL));
let atividade = await lerJson("atividade.json", []);
const ditado = criarDitado(pastaDosModelos(DADOS));

// Uma ação por vez, para duas mudanças ao mesmo tempo não se atropelarem no arquivo.
let fila = Promise.resolve();
const emFila = (fn) => (fila = fila.then(fn, fn));

// ---------- aparelhos ----------

const hash = (chave) => createHash("sha256").update(chave).digest("hex");
let codigo = { valor: "", ate: 0 };
const tentativas = new Map(); // ip -> { n, desde }

function codigoAtual() {
  if (Date.now() > codigo.ate) codigo = { valor: String(randomInt(0, 1_000_000)).padStart(6, "0"), ate: Date.now() + VALIDADE_CODIGO };
  return codigo;
}

// Dono = o próprio computador abrindo localhost. Pedido que chega por um proxy (tailscale serve, nginx) também vem de
// 127.0.0.1, então qualquer cabeçalho de encaminhamento tira a confiança.
function ehDono(req) {
  const ip = req.socket.remoteAddress;
  const local = ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
  return local && !req.headers["x-forwarded-for"] && !req.headers["forwarded"] && !req.headers["tailscale-user-login"];
}

function aparelhoDoPedido(req) {
  const chave = /(?:^|;\s*)hub_chave=([a-f0-9]{64})/.exec(req.headers.cookie || "")?.[1];
  if (!chave) return null;
  const h = Buffer.from(hash(chave));
  return aparelhos.find((a) => a.tipo !== "agente" && timingSafeEqual(Buffer.from(a.hash), h)) ?? null;
}

const autorizado = (req) => ehDono(req) || aparelhoDoPedido(req) !== null;

// Agentes de IA entram por MCP com "Authorization: Bearer <chave>". A chave é de um agente (não de um celular) e tem
// escopo: "ler" ou "escrever".
function agenteDoPedido(req) {
  const chave = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || "")?.[1];
  if (!chave) return null;
  const h = Buffer.from(hash(chave));
  return aparelhos.find((a) => a.tipo === "agente" && timingSafeEqual(Buffer.from(a.hash), h)) ?? null;
}

// Mudança feita por qualquer lado (app, agente): valida, grava, avisa os aparelhos abertos.
async function agir(acao) {
  await emFila(async () => {
    estado = aplicar(estado, acao);
    await gravarJson("hub.json", estado);
  });
  avisarTodos();
  return estado;
}

function registrar(agente, ferramenta, args, ok, escreveu) {
  // Só o nome dos campos e um resumo curto: o log mostra o que o agente fez, não guarda o conteúdo inteiro.
  const resumo = Object.entries(args).map(([k, v]) => `${k}: ${String(typeof v === "object" ? JSON.stringify(v) : v).slice(0, 80)}`).join(" · ").slice(0, 240);
  atividade = [{ em: new Date().toISOString(), agente: agente.nome, ferramenta, resumo, ok, escreveu }, ...atividade].slice(0, 300);
  agente.ultimoUso = new Date().toISOString();
  emFila(() => Promise.all([gravarJson("atividade.json", atividade), gravarJson("aparelhos.json", aparelhos)]));
  if (escreveu) avisarTodos("kb");
  avisarTodos("agentes");
}

async function mcp(req, res) {
  if (req.method !== "POST") return responder(res, 405, { erro: "use POST (MCP Streamable HTTP, sem sessão)" }, { Allow: "POST" });
  if (!mesmaOrigem(req)) return responder(res, 403, { erro: "origem recusada" });
  const agente = agenteDoPedido(req);
  if (!agente) return responder(res, 401, { erro: "chave de agente ausente ou inválida. Crie uma na área Agentes do hub." }, { "WWW-Authenticate": 'Bearer realm="ring-hub"' });
  const corpo = await lerCorpo(req, 2 * 1024 * 1024);
  const ctx = { estado: () => estado, agir, kb, agente, registrar: (f, a, ok, esc) => registrar(agente, f, a, ok, esc) };
  const lista = Array.isArray(corpo) ? corpo : [corpo];
  const respostas = (await Promise.all(lista.map((m) => atender(m, ctx)))).filter(Boolean);
  if (!respostas.length) {
    res.writeHead(202, CABECALHOS);
    return res.end();
  }
  responder(res, 200, Array.isArray(corpo) ? respostas : respostas[0]);
}

// Pontes de Docker e máquinas virtuais não são alcançáveis pelo celular; a rede de casa vem primeiro.
function enderecosNaRede() {
  return Object.entries(networkInterfaces())
    .filter(([nome]) => !/^(docker|br-|veth|virbr|vmnet|vboxnet)/.test(nome))
    .flatMap(([, lista]) => lista)
    .filter((i) => i.family === "IPv4" && !i.internal)
    .sort((a, b) => /^(192\.168|10)\./.test(b.address) - /^(192\.168|10)\./.test(a.address))
    .map((i) => `http://${i.address}:${PORTA}`);
}

// ---------- tempo real ----------

const ouvintes = new Set();
function avisarTodos(o = "estado") {
  for (const res of ouvintes) res.write(`event: mudou\ndata: ${JSON.stringify({ o })}\n\n`);
}

// ---------- http ----------

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ics": "text/calendar; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

const CABECALHOS = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

function responder(res, status, corpo, extra = {}) {
  res.writeHead(status, { ...CABECALHOS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(corpo));
}

async function lerCorpo(req, limite = 256 * 1024) {
  if (!String(req.headers["content-type"]).startsWith("application/json")) throw new ErroAcao("envie JSON");
  let tamanho = 0;
  const partes = [];
  for await (const p of req) {
    tamanho += p.length;
    if (tamanho > limite) throw new ErroAcao("pedido grande demais");
    partes.push(p);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString("utf8"));
  } catch {
    throw new ErroAcao("JSON inválido");
  }
}

// Escrita só da mesma origem: outro site aberto no celular não consegue mandar ações com o cookie dele.
function mesmaOrigem(req) {
  if (!req.headers.origin) return true;
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function api(req, res, caminho) {
  if (req.method === "POST" && !mesmaOrigem(req)) return responder(res, 403, { erro: "origem recusada" });

  if (caminho === "/api/parear" && req.method === "POST") {
    const ip = req.socket.remoteAddress;
    const t = tentativas.get(ip);
    if (t && Date.now() - t.desde < VALIDADE_CODIGO && t.n >= 5) return responder(res, 429, { erro: "muitas tentativas, espere 5 minutos" });
    const { codigo: enviado, nome } = await lerCorpo(req);
    const atual = codigoAtual();
    if (typeof enviado !== "string" || enviado !== atual.valor) {
      tentativas.set(ip, t && Date.now() - t.desde < VALIDADE_CODIGO ? { ...t, n: t.n + 1 } : { n: 1, desde: Date.now() });
      return responder(res, 401, { erro: "código errado" });
    }
    tentativas.delete(ip);
    codigo = { valor: "", ate: 0 }; // código usado não vale de novo
    const chave = randomBytes(32).toString("hex");
    const aparelho = { id: randomBytes(6).toString("hex"), nome: String(nome || "Celular").slice(0, 40), hash: hash(chave), desde: new Date().toISOString() };
    await emFila(async () => {
      aparelhos = [...aparelhos, aparelho];
      await gravarJson("aparelhos.json", aparelhos);
    });
    const umAno = 60 * 60 * 24 * 365;
    return responder(res, 200, { ok: true }, { "Set-Cookie": `hub_chave=${chave}; Path=/; Max-Age=${umAno}; HttpOnly; SameSite=Strict` });
  }

  if (!autorizado(req)) return responder(res, 401, { erro: "aparelho não pareado" });

  if (caminho === "/api/dados" && req.method === "GET") return responder(res, 200, { estado, dono: ehDono(req) });

  if (caminho === "/api/acao" && req.method === "POST") {
    await agir(await lerCorpo(req, 2 * 1024 * 1024));
    return responder(res, 200, { estado });
  }

  // ---------- agentes e memória ----------
  if (caminho === "/api/agentes" && req.method === "GET")
    return responder(res, 200, { agentes: aparelhos.filter((a) => a.tipo === "agente").map(({ hash, ...a }) => a), atividade: atividade.slice(0, 120), dono: ehDono(req) });
  if (caminho === "/api/memoria/lembrar" && req.method === "POST") {
    const { assunto, fato, fonte } = await lerCorpo(req);
    const caminhoNota = caminhoDoAssunto(assunto);
    let novo = false;
    await emFila(async () => {
      const r = comFato(await kb.ler(caminhoNota).catch(() => ""), { assunto, fato, fonte: String(fonte || "Ringo").slice(0, 40), dia: hojeDe() });
      novo = r.novo;
      if (novo) await kb.salvar(caminhoNota, r.texto);
    }).catch((e) => {
      throw new ErroAcao(e.message);
    });
    avisarTodos("kb");
    return responder(res, 200, { caminho: caminhoNota, novo });
  }

  if (caminho === "/api/eventos" && req.method === "GET") {
    res.writeHead(200, { ...CABECALHOS, "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write(": oi\n\n");
    ouvintes.add(res);
    const pulso = setInterval(() => res.write(": pulso\n\n"), 25_000);
    req.on("close", () => {
      clearInterval(pulso);
      ouvintes.delete(res);
    });
    return;
  }

  // ---------- KnowledgeBase ----------
  const q = new URL(req.url, "http://x").searchParams;
  if (caminho === "/api/kb" && req.method === "GET") return responder(res, 200, await kb.listar());
  if (caminho === "/api/kb/nota" && req.method === "GET") return responder(res, 200, { caminho: q.get("caminho"), texto: await kb.ler(q.get("caminho")) });
  if (caminho === "/api/kb/busca" && req.method === "GET") return responder(res, 200, await kb.buscar(q.get("q")));
  if (caminho === "/api/kb/tudo" && req.method === "GET") return responder(res, 200, await kb.tudo());
  if (caminho === "/api/kb/rag.jsonl" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Content-Disposition": `attachment; filename="kb-${hojeDe()}.jsonl"`, "Cache-Control": "no-store" });
    return res.end(paraJsonl(await kb.tudo()));
  }
  if (caminho.startsWith("/api/kb/") && req.method === "POST") {
    const c = await lerCorpo(req, 2 * 1024 * 1024);
    let resposta = { ok: true };
    await emFila(async () => {
      if (caminho === "/api/kb/salvar") resposta.caminho = await kb.salvar(c.caminho, c.texto, { nova: c.nova === true });
      else if (caminho === "/api/kb/mover") resposta.caminho = await kb.mover(c.de, c.para);
      else if (caminho === "/api/kb/apagar") await kb.apagar(c.caminho, { pasta: c.pasta === true });
      else if (caminho === "/api/kb/pasta") await kb.criarPasta(c.caminho);
      else throw new ErroAcao("não existe");
    });
    avisarTodos("kb");
    return responder(res, 200, resposta);
  }

  // ---------- Ditado (o navegador grava, o Whisper transcreve aqui) ----------
  if (caminho === "/api/ditado" && req.method === "GET") {
    if (q.get("preparar") === "1") ditado.preparar();
    return responder(res, 200, await ditado.estado());
  }
  if (caminho === "/api/ditado" && req.method === "POST") {
    if (req.headers["content-type"] !== "application/octet-stream") throw new ErroAcao("envie o áudio cru");
    const limite = TAXA * 2 * (MAXIMO_S + 30);
    const partes = [];
    let tamanho = 0;
    for await (const p of req) {
      tamanho += p.length;
      if (tamanho > limite) throw new ErroAcao("gravação longa demais (máximo 15 minutos)");
      partes.push(p);
    }
    try {
      return responder(res, 200, { texto: await ditado.transcrever(Buffer.concat(partes)) });
    } catch (e) {
      throw new ErroAcao(e.message);
    }
  }

  // ---------- IA ----------
  if (caminho === "/api/ia" && req.method === "POST") {
    const c = await lerCorpo(req, 5 * 1024 * 1024);
    return responder(res, 200, { texto: await perguntar(configIa, c) });
  }
  if (caminho === "/api/ia/config" && req.method === "GET") {
    const { chave, ...resto } = configIa;
    return responder(res, 200, { ...resto, temChave: !!chave, podeMudar: ehDono(req) });
  }

  // Daqui para baixo, só o próprio computador: ver o código, o QR, tirar aparelhos, configurar a IA e o backup.
  if (!ehDono(req)) return responder(res, 403, { erro: "só no computador do hub" });

  if (caminho === "/api/deck" && req.method === "GET") {
    const { valor, ate } = codigoAtual();
    const enderecos = enderecosNaRede();
    const alvo = enderecos[0] ?? `http://localhost:${PORTA}`;
    const qr = await QRCode.toString(`${alvo}/#parear=${valor}`, { type: "svg", margin: 1 });
    return responder(res, 200, { codigo: valor, ate, enderecos, qr, aparelhos: aparelhos.filter((a) => a.tipo !== "agente").map(({ hash, ...a }) => a) });
  }

  if (caminho === "/api/agentes/criar" && req.method === "POST") {
    const { nome, escopo } = await lerCorpo(req);
    const chave = randomBytes(32).toString("hex");
    const agente = { id: randomBytes(6).toString("hex"), tipo: "agente", nome: String(nome || "Agente").trim().slice(0, 40) || "Agente", escopo: escopo === "escrever" ? "escrever" : "ler", hash: hash(chave), desde: new Date().toISOString() };
    await emFila(async () => {
      aparelhos = [...aparelhos, agente];
      await gravarJson("aparelhos.json", aparelhos);
    });
    avisarTodos("agentes");
    // A chave só aparece agora; o hub guarda apenas o hash.
    return responder(res, 200, { id: agente.id, chave, url: `http://localhost:${PORTA}/mcp`, raiz: RAIZ });
  }
  if (caminho === "/api/agentes/escopo" && req.method === "POST") {
    const { id, escopo } = await lerCorpo(req);
    const a = aparelhos.find((x) => x.id === id && x.tipo === "agente");
    if (!a) throw new ErroAcao("agente não encontrado");
    a.escopo = escopo === "escrever" ? "escrever" : "ler";
    await emFila(() => gravarJson("aparelhos.json", aparelhos));
    avisarTodos("agentes");
    return responder(res, 200, { ok: true });
  }

  if (caminho === "/api/aparelhos/tirar" && req.method === "POST") {
    const { id } = await lerCorpo(req);
    await emFila(async () => {
      aparelhos = aparelhos.filter((a) => a.id !== id);
      await gravarJson("aparelhos.json", aparelhos);
    });
    return responder(res, 200, { ok: true });
  }

  if (caminho === "/api/ia/config" && req.method === "POST") {
    const c = await lerCorpo(req);
    configIa = validarConfigIa(c, configIa);
    await gravarJson("ia.json", configIa);
    return responder(res, 200, { ok: true });
  }

  if (caminho === "/api/backup" && req.method === "GET") {
    const nome = `ring-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    return responder(res, 200, { app: "ring-hub", versao: 2, criado: new Date().toISOString(), estado, kb: await kb.tudo() }, { "Content-Disposition": `attachment; filename="${nome}"` });
  }

  // Restaurar troca tudo pelo backup; o estado atual vai antes para dados/antes-de-restaurar.json.
  if (caminho === "/api/restaurar" && req.method === "POST") {
    const b = await lerCorpo(req, 100 * 1024 * 1024);
    if (b?.app !== "ring-hub" || typeof b.estado !== "object") throw new ErroAcao("isso não é um backup do RING Hub");
    // Cada item passa pela mesma validação de uma ação; um item ruim recusa o backup inteiro.
    const lido = migrar(b.estado);
    const novo = aplicar(estadoVazio(), { tipo: "config", dados: lido.config ?? {} });
    for (const colecao of Object.keys(COLECOES))
      novo[colecao] = (Array.isArray(lido[colecao]) ? lido[colecao] : []).map((x) => ({
        id: /^[\w-]{1,64}$/.test(x?.id) ? x.id : randomBytes(8).toString("hex"),
        ...validar(COLECOES[colecao], x, colecao),
      }));
    await emFila(async () => {
      await gravarJson("antes-de-restaurar.json", estado);
      estado = novo;
      await gravarJson("hub.json", estado);
      for (const n of Array.isArray(b.kb) ? b.kb : []) await kb.salvar(n.caminho, n.texto);
    });
    avisarTodos("estado");
    avisarTodos("kb");
    return responder(res, 200, { ok: true });
  }

  responder(res, 404, { erro: "não existe" });
}

async function arquivo(res, caminho) {
  // As regras ficam em nucleo/ para o servidor e o app usarem os mesmos arquivos.
  if (/^\/nucleo\/[a-z]+\.mjs$/.test(caminho)) return enviar(res, join(NUCLEO, caminho.slice(8)));
  const relativo = normalize(caminho === "/" ? "/index.html" : caminho).replace(/^([/\\])+/, "");
  const alvo = join(PUBLICO, relativo);
  if (!alvo.startsWith(PUBLICO + "/") && alvo !== PUBLICO) return responder(res, 404, { erro: "não existe" });
  return enviar(res, alvo);
}

// Sem cache longo: na rede de casa baixar de novo é instantâneo, e uma versão nova chega no celular na hora.
async function enviar(res, alvo) {
  try {
    const corpo = await readFile(alvo);
    res.writeHead(200, { ...CABECALHOS, "Content-Type": TIPOS[extname(alvo)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(corpo);
  } catch {
    responder(res, 404, { erro: "não existe" });
  }
}

const servidor = createServer(async (req, res) => {
  const caminho = new URL(req.url, "http://x").pathname;
  try {
    if (caminho === "/mcp") await mcp(req, res);
    else if (caminho.startsWith("/api/")) await api(req, res, caminho);
    else if (req.method === "GET") await arquivo(res, caminho);
    else responder(res, 405, { erro: "método não permitido" });
  } catch (e) {
    if (e instanceof ErroAcao) return responder(res, 400, { erro: e.message });
    console.error(e);
    if (!res.headersSent) responder(res, 500, { erro: "erro no servidor" });
  }
});

servidor.listen(PORTA, () => {
  console.log(`\n  RING Hub rodando.\n\n  Neste computador:  http://localhost:${PORTA}`);
  for (const e of enderecosNaRede()) console.log(`  Na rede (celular): ${e}`);
  console.log(`\n  Dados em ${DADOS}\n`);
});
