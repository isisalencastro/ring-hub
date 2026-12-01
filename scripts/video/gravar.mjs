// Grava o vídeo demo: duas abas (computador e celular pareado) com screencast, cursor falso e legendas.
// Uso: HUB_IP=<ip do pc na rede> node gravar.mjs <saida> <codigo-de-pareamento>
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const [saida, codigo] = process.argv.slice(2);
mkdirSync(`${saida}/pc`, { recursive: true });
mkdirSync(`${saida}/cel`, { recursive: true });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const navegadores = [];

// Um Chromium por aba: o screencast do headless só manda quadros da aba ativa de cada navegador.
async function abrir(url, w, h, movel, pasta) {
  const porta = 9600 + Math.floor(Math.random() * 300);
  const nome = pasta.split("/").pop();
  navegadores.push(spawn("chromium", ["--headless=new", "--no-sandbox", `--remote-debugging-port=${porta}`, `--user-data-dir=${saida}/perfil-${nome}`, "--lang=pt-BR", "--hide-scrollbars", `--window-size=${w},${h}`, "about:blank"], { stdio: "ignore" }));
  let alvo;
  for (let i = 0; i < 50 && !alvo; i++) {
    await espera(200);
    alvo = await fetch(`http://127.0.0.1:${porta}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null);
  }
  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const pend = new Map();
  const quadros = [];
  const erros = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) pend.get(d.id)(d), pend.delete(d.id);
    if (d.method === "Page.screencastFrame") {
      const i = quadros.length;
      writeFileSync(`${pasta}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(d.params.data, "base64"));
      quadros.push(d.params.metadata.timestamp);
      ws.send(JSON.stringify({ id: ++n, method: "Page.screencastFrameAck", params: { sessionId: d.params.sessionId } }));
    }
    if (d.method === "Runtime.exceptionThrown") erros.push(d.params.exceptionDetails.exception?.description);
  };
  const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  await cmd("Page.enable");
  await cmd("Runtime.enable");
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: movel ? 2 : 1, mobile: movel });
  await cmd("Page.navigate", { url });
  const js = async (expr) => {
    const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) erros.push(r.result.exceptionDetails.exception?.description);
    return r.result?.result?.value;
  };
  return { cmd, js, quadros, erros, w, h, gravar: () => cmd("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: movel ? 780 : w, maxHeight: movel ? 1688 : h, everyNthFrame: 1 }), parar: () => cmd("Page.stopScreencast") };
}

// Cursor falso, legenda e um jeito de "digitar" letra por letra (o headless não desenha o mouse).
const AJUDA = `
  if (!window.__demo) {
    const c = document.createElement("div");
    c.id = "cursor-demo";
    c.style.cssText = "position:fixed;z-index:99999;left:50%;top:60%;width:22px;height:22px;pointer-events:none;transition:left .6s cubic-bezier(.22,1,.36,1),top .6s cubic-bezier(.22,1,.36,1),transform .15s";
    c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9-7 2-3 7z" fill="#0b0b0f" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    const l = document.createElement("div");
    l.id = "legenda-demo";
    l.style.cssText = "position:fixed;z-index:99998;left:50%;bottom:28px;transform:translateX(-50%) translateY(20px);opacity:0;transition:all .4s cubic-bezier(.22,1,.36,1);background:#0b0b0f;color:#fff;font:600 17px Geist,system-ui,sans-serif;padding:12px 22px;border-radius:999px;box-shadow:0 20px 50px -15px rgba(16,38,110,.5);white-space:nowrap";
    document.body.appendChild(l);
    window.__demo = {
      legenda(t) { l.textContent = t; l.style.opacity = t ? 1 : 0; l.style.transform = "translateX(-50%) translateY(" + (t ? 0 : 20) + "px)"; },
      async apontar(sel, clicar = true) {
        const e = typeof sel === "string" ? document.querySelector(sel) : sel;
        if (!e) throw new Error("sem " + sel);
        e.scrollIntoView({ block: "nearest", behavior: "smooth" });
        await new Promise((r) => setTimeout(r, 250));
        const b = e.getBoundingClientRect();
        c.style.left = b.left + Math.min(b.width / 2, 60) + "px";
        c.style.top = b.top + b.height / 2 + "px";
        await new Promise((r) => setTimeout(r, 650));
        if (clicar) { c.style.transform = "scale(.8)"; await new Promise((r) => setTimeout(r, 120)); c.style.transform = ""; e.focus?.(); e.click(); }
      },
      async digitar(sel, texto) {
        const e = document.querySelector(sel);
        await this.apontar(e);
        for (const ch of texto) { e.value += ch; e.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 55)); }
      },
    };
  }`;

const cel = await abrir(`http://${process.env.HUB_IP ?? "127.0.0.1"}:4747/#parear=${codigo}`, 390, 844, true, `${saida}/cel`);
await espera(3000);
const pc = await abrir("http://localhost:4747/#hoje", 1440, 900, false, `${saida}/pc`);
await espera(3000);
await pc.js(AJUDA);
await cel.js(AJUDA);
await cel.js(`location.hash = "#hoje"`);
const marcas = [];
const t0 = Date.now();
const marca = (nome) => marcas.push([nome, (Date.now() - t0) / 1000]);
await pc.gravar();
await cel.gravar();

const P = (e) => pc.js(`${AJUDA} ${e}`);
const C = (e) => cel.js(`${AJUDA} ${e}`);
const leg = async () => {}; // as legendas agora entram na composição
const ret = async (q, nome, sel) => marcas.push([nome + ":ret", await q(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]`)]);

// ---------- roteiro ----------
marca("pc");
marca("hoje");
await espera(2200);
marca("captura"); await ret(P, "captura", "[data-form=captura]");
await P(`await __demo.digitar("[data-captura]", "dentista sexta 14:30")`);
await espera(900);
await P(`document.querySelector("[data-form=captura]").requestSubmit()`);
await espera(900);
await P(`await __demo.digitar("[data-captura]", "gastei 32 no almoço")`);
await espera(800);
await P(`document.querySelector("[data-form=captura]").requestSubmit()`);
await espera(1200);
marca("agenda");
await P(`await __demo.apontar('.trilho a[href="#agenda"]')`);
await espera(2400);
marca("estudos");
await P(`await __demo.apontar('.trilho a[href="#estudos"]')`);
await espera(1400);
await P(`await __demo.apontar('a[href="#estudos/revisar"]')`);
await espera(1200);
await ret(P, "flashcard", ".flashcard"); marca("revelar"); await P(`await __demo.apontar('[data-acao=revelar]')`);
await espera(1300);
await P(`await __demo.apontar('[data-acao=responder][data-r="2"]')`);
await espera(1200);
marca("kb");
await P(`location.hash = "#kb/" + encodeURIComponent("Estudos/Estruturas de Dados/Aula 3 - Grafos.md")`);
await espera(2400);
marca("rede"); await P(`await __demo.apontar('a[href="#kb/grafo"]')`);
await espera(2400);
marca("financas");
await P(`await __demo.apontar('.trilho a[href="#financas"]')`);
await espera(3000);
await ret(P, "situacao", ".situacao"); await ret(P, "tabela", ".tabela-saldos"); marca("foco");
await P(`await __demo.apontar('.trilho a[href="#bemestar"]')`);
await espera(1200);
await ret(P, "anel", ".foco-anel"); await P(`await __demo.apontar('[data-form=foco] button.botao')`);
await espera(2600);
marca("busca");
await P(`await __demo.apontar('[data-acao=abrir-busca]')`);
await espera(500);
await P(`const i = document.querySelector("#busca-rapida input"); for (const ch of "grafos") { i.value += ch; i.dispatchEvent(new Event("input")); await new Promise(r => setTimeout(r, 90)); }`);
await espera(1600);
await P(`document.getElementById("busca-rapida").close(); document.querySelector("[data-acao=foco-parar]")?.removeAttribute("data-confirmar"); localStorage.removeItem("hub:foco"); location.hash = "#hoje"`);
await espera(1500);
marca("dupla");
marca("sync");
await leg(C, "");
await C(`location.hash = "#bemestar"`);
await espera(1600);
marca("toque-habito-antes"); await C(`await __demo.apontar(document.querySelector('.checklist li:not(.feito) [data-acao=habito-marcar], .habito:not(.feito) .habito-corpo'))`);
await espera(2200);
await C(`location.hash = "#hoje"`);
await espera(1000);
await C(`await __demo.digitar("[data-captura]", "ligar pro banco 15h")`);
await espera(600);
marca("envio-celular"); await C(`document.querySelector("[data-form=captura]").requestSubmit()`);
await espera(2600);
await C(`location.hash = "#financas"`);
await espera(2600);
marca("fim");
await espera(400);
await pc.parar();
await cel.parar();
writeFileSync(`${saida}/tempos.json`, JSON.stringify({ t0: t0 / 1000, marcas, pc: pc.quadros, cel: cel.quadros }));
console.log("quadros", pc.quadros.length, cel.quadros.length, "erros", [...pc.erros, ...cel.erros].filter(Boolean));
navegadores.forEach((n) => n.kill());
