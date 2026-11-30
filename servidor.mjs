#!/usr/bin/env node
// O servidor do RING Hub: roda no seu computador, guarda tudo num arquivo JSON e serve o app para o celular.
// O computador em que ele roda é o "deck": quem abre http://localhost é dono; qualquer outro aparelho entra com o
// código de 6 dígitos que aparece na tela do computador.
import { createServer } from "node:http";
import { randomBytes, randomInt, createHash, timingSafeEqual } from "node:crypto";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { join, normalize, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { aplicar, ErroAcao, estadoVazio } from "./nucleo.mjs";

const RAIZ = dirname(fileURLToPath(import.meta.url));
const PUBLICO = join(RAIZ, "public");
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

let estado = { ...estadoVazio(), ...(await lerJson("hub.json", {})) };
let aparelhos = await lerJson("aparelhos.json", []);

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
  return aparelhos.find((a) => timingSafeEqual(Buffer.from(a.hash), h)) ?? null;
}

const autorizado = (req) => ehDono(req) || aparelhoDoPedido(req) !== null;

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
function avisarTodos() {
  for (const res of ouvintes) res.write("event: mudou\ndata: {}\n\n");
}

// ---------- http ----------

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

const CABECALHOS = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

function responder(res, status, corpo, extra = {}) {
  res.writeHead(status, { ...CABECALHOS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(corpo));
}

async function lerCorpo(req) {
  if (!String(req.headers["content-type"]).startsWith("application/json")) throw new ErroAcao("envie JSON");
  let tamanho = 0;
  const partes = [];
  for await (const p of req) {
    tamanho += p.length;
    if (tamanho > 64 * 1024) throw new ErroAcao("pedido grande demais");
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
    const acao = await lerCorpo(req);
    await emFila(async () => {
      estado = aplicar(estado, acao);
      await gravarJson("hub.json", estado);
    });
    avisarTodos();
    return responder(res, 200, { estado });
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

  // Daqui para baixo, só o próprio computador: ver o código, o QR e tirar aparelhos.
  if (!ehDono(req)) return responder(res, 403, { erro: "só no computador do hub" });

  if (caminho === "/api/deck" && req.method === "GET") {
    const { valor, ate } = codigoAtual();
    const enderecos = enderecosNaRede();
    const alvo = enderecos[0] ?? `http://localhost:${PORTA}`;
    const qr = await QRCode.toString(`${alvo}/#parear=${valor}`, { type: "svg", margin: 1 });
    return responder(res, 200, { codigo: valor, ate, enderecos, qr, aparelhos: aparelhos.map(({ hash, ...a }) => a) });
  }

  if (caminho === "/api/aparelhos/tirar" && req.method === "POST") {
    const { id } = await lerCorpo(req);
    await emFila(async () => {
      aparelhos = aparelhos.filter((a) => a.id !== id);
      await gravarJson("aparelhos.json", aparelhos);
    });
    return responder(res, 200, { ok: true });
  }

  responder(res, 404, { erro: "não existe" });
}

async function arquivo(res, caminho) {
  // As regras ficam na raiz para o servidor e o app usarem o mesmo arquivo.
  if (caminho === "/nucleo.mjs") return enviar(res, join(RAIZ, "nucleo.mjs"));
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
    if (caminho.startsWith("/api/")) await api(req, res, caminho);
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
