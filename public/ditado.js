// Ditado nas notas: o navegador grava o microfone, converte para PCM 16 kHz mono e manda ao hub, que transcreve com
// o Whisper no próprio computador (ditado.mjs). O texto entra onde está o cursor. O microfone do navegador só abre em
// "contexto seguro": no computador do hub (localhost) ou por HTTPS (Tailscale). Pelo Wi-Fi comum, o celular usa o
// microfone do teclado.
import { ico } from "./icones.js";

const TAXA = 16000;
const MAXIMO = 15 * 60; // segundos, igual ao servidor
const g = { fase: "parado", inicio: 0, pedacos: [], taxa: TAXA, fluxo: null, audio: null, form: null, timer: null, cursor: null };

// Só o botão muda: redesenhar a tela recriaria o campo e perderia o cursor e o que ainda não foi salvo.
const atualizar = () => document.querySelectorAll("[data-ditado]").forEach((el) => (el.innerHTML = botao(el.dataset.ditado)));

const relogio = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** O botão, já no estado atual (a tela pode se redesenhar no meio da gravação). */
export const botaoDitado = (form) => `<span data-ditado="${form}">${botao(form)}</span>`;

function botao(form) {
  if (g.fase === "ouvindo" && g.form === form)
    return `<button type="button" class="botao secundario mini ditando" data-acao="ditar" aria-label="Parar e transcrever">${ico("square", 14)}<span class="relogio-ditado">${relogio(Math.floor((Date.now() - g.inicio) / 1000))}</span></button>`;
  if (g.fase === "escrevendo" && g.form === form) return `<button type="button" class="botao secundario mini" disabled>${ico("loader", 14)}Transcrevendo…</button>`;
  return `<button type="button" class="botao secundario mini" data-acao="ditar" title="Fale e o texto entra na nota">${ico("mic", 14)}Ditar</button>`;
}

export async function ditar(ctx, _d, el) {
  if (g.fase === "ouvindo") return parar(ctx);
  if (g.fase !== "parado") return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
    return ctx.avisar("Aqui o navegador não libera o microfone (só no computador do hub ou por HTTPS, como pelo Tailscale). No celular, use o microfone do teclado.");
  const estado = await ctx.pedir("/api/ditado?preparar=1").catch(() => null);
  if (!estado?.disponivel) return ctx.avisar("O ditado não está instalado neste hub. No computador dele: npm i @huggingface/transformers");
  g.form = el.closest("form")?.dataset.form ?? null;
  const campo = el.closest("form")?.querySelector('textarea[name="texto"]');
  g.cursor = campo ? [campo.selectionStart, campo.selectionEnd] : null;
  try {
    g.fluxo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  } catch {
    return ctx.avisar("O microfone não foi liberado.");
  }
  // 16 kHz direto quando o navegador deixa; senão grava na taxa dele e reamostra no fim.
  try {
    g.audio = new AudioContext({ sampleRate: TAXA });
  } catch {
    g.audio = new AudioContext();
  }
  g.taxa = g.audio.sampleRate;
  g.pedacos = [];
  const fonte = g.audio.createMediaStreamSource(g.fluxo);
  // shortcut: ScriptProcessor é antigo mas funciona em todo navegador sem arquivo extra; trocar por AudioWorklet se sumir.
  const no = g.audio.createScriptProcessor(4096, 1, 1);
  no.onaudioprocess = (e) => g.pedacos.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  fonte.connect(no);
  no.connect(g.audio.destination);
  g.fase = "ouvindo";
  g.inicio = Date.now();
  g.timer = setInterval(() => {
    const s = Math.floor((Date.now() - g.inicio) / 1000);
    if (s >= MAXIMO) return parar(ctx);
    const r = document.querySelector(".relogio-ditado");
    if (r) r.textContent = relogio(s);
  }, 500);
  atualizar();
}

async function parar(ctx) {
  clearInterval(g.timer);
  g.fluxo?.getTracks().forEach((t) => t.stop());
  await g.audio?.close().catch(() => {});
  g.fase = "escrevendo";
  atualizar();
  try {
    const r = await fetch("/api/ditado", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: paraPcm(g.pedacos, g.taxa) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || "não deu para transcrever");
    if (j.texto) inserir(ctx, j.texto);
    else ctx.avisar("Não ouvi nada. Tente falar mais perto do microfone.");
  } catch (e) {
    ctx.avisar(e.message);
  } finally {
    g.fase = "parado";
    g.pedacos = [];
    atualizar();
  }
}

// Junta os pedaços, reamostra para 16 kHz (média por janela) e vira PCM 16 bits little-endian.
export function paraPcm(pedacos, taxa) {
  const total = pedacos.reduce((n, p) => n + p.length, 0);
  const tudo = new Float32Array(total);
  let o = 0;
  for (const p of pedacos) tudo.set(p, o), (o += p.length);
  const passo = taxa / TAXA;
  const n = Math.floor(total / passo);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * passo), b = Math.max(a + 1, Math.floor((i + 1) * passo));
    let soma = 0;
    for (let j = a; j < b; j++) soma += tudo[j];
    const v = Math.max(-1, Math.min(1, soma / (b - a)));
    pcm[i] = v < 0 ? v * 32768 : v * 32767;
  }
  return pcm.buffer;
}

// No cursor da nota que estava aberta; se a pessoa saiu do editor, o texto não se perde.
function inserir(ctx, texto) {
  const area = document.querySelector(`form[data-form="${g.form}"] textarea[name="texto"]`);
  if (!area) {
    navigator.clipboard?.writeText(texto).catch(() => {});
    return ctx.avisar(`Você saiu da nota; o texto foi copiado: “${texto.slice(0, 80)}…”`);
  }
  const [ini, fim] = (g.cursor ?? [area.value.length, area.value.length]).map((n) => Math.min(n, area.value.length));
  const antes = area.value.slice(0, ini);
  const pre = antes && !/\s$/.test(antes) ? " " : "";
  area.setRangeText(pre + texto + " ", ini, fim, "end");
  area.focus();
  area.dispatchEvent(new Event("input", { bubbles: true }));
}
