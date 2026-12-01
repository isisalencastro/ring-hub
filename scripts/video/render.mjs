// Renderiza a composição quadro a quadro: node render.mjs <url> <saida> [fps] [de] [ate]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const [url, saida, fps = "30", de, ate] = process.argv.slice(2);
mkdirSync(saida, { recursive: true });
const porta = 9900 + Math.floor(Math.random() * 90);
const cr = spawn("chromium", ["--headless=new", "--no-sandbox", `--remote-debugging-port=${porta}`, `--user-data-dir=${saida}-perfil`, "--hide-scrollbars", "--window-size=1920,1080", "about:blank"], { stdio: "ignore" });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let alvo;
for (let i = 0; i < 50 && !alvo; i++) {
  await espera(200);
  alvo = await fetch(`http://127.0.0.1:${porta}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null);
}
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) pend.get(d.id)(d), pend.delete(d.id); if (d.method === "Runtime.exceptionThrown") console.error(d.params.exceptionDetails.exception?.description); };
const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (e) => (await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await cmd("Page.enable");
await cmd("Runtime.enable");
await cmd("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await cmd("Page.navigate", { url });
for (let i = 0; i < 100 && !(await js("window.pronto === true")); i++) await espera(100);
const total = await js("window.TOTAL");
const F = Number(fps);
const i0 = de ? Math.round(Number(de) * F) : 0;
const i1 = ate ? Math.round(Number(ate) * F) : Math.round(total * F);
console.log("total", total, "quadros", i1 - i0);
for (let i = i0; i < i1; i++) {
  await js(`window.render(${i / F})`);
  const r = await cmd("Page.captureScreenshot", { format: "jpeg", quality: 92 });
  writeFileSync(`${saida}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(r.result.data, "base64"));
  if (i % 150 === 0) console.log("quadro", i);
}
cr.kill();
