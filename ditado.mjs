// Ditado: a pessoa fala e o texto entra na nota. Como na RING, tudo acontece no computador do hub, sem serviço de
// fora: o navegador grava e manda o áudio cru (PCM 16 kHz, 16 bits, mono) e o Whisper transcreve aqui mesmo, pelo
// transformers.js. A biblioteca é dependência opcional (é pesada) e o modelo (~80 MB) baixa na primeira vez para
// dados/modelos. O áudio fica só na memória: nunca vai para o disco.
import { join } from "node:path";

export const MODELO = process.env.HUB_DITADO_MODELO || "onnx-community/whisper-base";
export const TAXA = 16_000;
export const MAXIMO_S = 15 * 60; // uma gravação passa disso, o app para sozinho
const OCIOSO = 10 * 60_000; // sem ditado por esse tempo, o modelo sai da memória

export function criarDitado(pastaModelos) {
  let biblioteca; // undefined = ainda não tentou, null = não instalada
  let asr = null;
  let carregando = null;
  let ocioso;
  let fila = Promise.resolve();

  async function lib() {
    if (biblioteca === undefined) biblioteca = await import("@huggingface/transformers").catch(() => null);
    return biblioteca;
  }

  /** Carrega o modelo uma vez (na primeira vez ele baixa). Chamadas ao mesmo tempo esperam a mesma carga. */
  async function preparar() {
    if (asr) return asr;
    const t = await lib();
    if (!t) throw new Error("o ditado não está instalado neste hub: rode npm i @huggingface/transformers");
    t.env.cacheDir = pastaModelos;
    carregando ??= t.pipeline("automatic-speech-recognition", MODELO, { dtype: "q8" }).then(
      (p) => ((asr = p), (carregando = null), p),
      (e) => ((carregando = null), Promise.reject(e)),
    );
    return carregando;
  }

  function soltarDepois() {
    clearTimeout(ocioso);
    ocioso = setTimeout(() => {
      asr?.dispose?.();
      asr = null;
    }, OCIOSO);
    ocioso.unref?.();
  }

  /** PCM 16 bits little-endian, 16 kHz, mono -> texto. Uma transcrição por vez. */
  function transcrever(pcm) {
    const tarefa = fila.then(async () => {
      const amostras = new Float32Array(pcm.length >> 1);
      for (let i = 0; i < amostras.length; i++) amostras[i] = pcm.readInt16LE(i * 2) / 32768;
      if (amostras.length < TAXA / 4) return "";
      const p = await preparar();
      const r = await p(amostras, { language: "portuguese", task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
      soltarDepois();
      return limpar(r.text);
    });
    fila = tarefa.catch(() => {});
    return tarefa;
  }

  return {
    transcrever,
    preparar: () => preparar().then(soltarDepois, () => {}),
    async estado() {
      return { disponivel: !!(await lib()), pronto: !!asr, carregando: !!carregando, modelo: MODELO };
    },
  };
}

/** O Whisper às vezes devolve espaço sobrando ou só pontuação para silêncio. */
export function limpar(texto) {
  const t = String(texto ?? "").replace(/\s+/g, " ").trim();
  return /^[\s.,!?…-]*$/.test(t) ? "" : t;
}

export const pastaDosModelos = (dados) => join(dados, "modelos");
